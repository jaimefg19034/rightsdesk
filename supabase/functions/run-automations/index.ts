import { createClient } from "npm:@supabase/supabase-js@2";
import { buildServiceAutomationTasks } from "./service-rules.mjs";
import { evaluateAutomationUsageReservation } from "../_shared/automation-entitlements.mjs";
import { evaluateAutomationOrigin } from "../_shared/automation-origin.mjs";
import { buildAutomationTaskDedupeIndex, hasAutomationTaskDuplicate } from "./dedupe.mjs";
const corsHeaders=(origin:string|null):Record<string,string>=>({
 ...(origin?{"Access-Control-Allow-Origin":origin}:{}),
 "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type, x-cron-secret",
 "Access-Control-Allow-Methods":"POST, OPTIONS",
 "Vary":"Origin"
});
const json=(body:unknown,status=200,headers:Record<string,string>={})=>Response.json(body,{status,headers});
const n=(v:unknown)=>Number.isFinite(Number(v))?Number(v):0;
Deno.serve(async req=>{
 const originPolicy=evaluateAutomationOrigin(req.headers.get("origin"),Deno.env.get("APP_BASE_URL"));
 const headers=corsHeaders(originPolicy.corsOrigin);
 if(req.method==="OPTIONS"){
  if(!originPolicy.allowed)return json({error:"Origin not allowed",details:originPolicy.reason},403);
  return new Response("ok",{headers});
 }
 if(!originPolicy.allowed)return json({error:"Origin not allowed",details:originPolicy.reason},403,headers);
 if(req.method!=="POST")return json({error:"Method not allowed"},405,headers);
 const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 const db=createClient(url,service);let currentOrg:string|null=null,currentRun:string|null=null;
 try{
  const body=await req.json().catch(()=>({}));const cronSecret=Deno.env.get("AUTOMATION_CRON_SECRET");const isCron=!!cronSecret&&req.headers.get("x-cron-secret")===cronSecret;
  let orgIds:string[]=[];let actorId:string|null=null;
  if(isCron){const {data:orgs,error}=await db.from("organizations").select("id");if(error)throw error;orgIds=(orgs||[]).map((o:any)=>o.id)}
  else{
   const token=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");if(!token)throw new Error("Authentication required");
   const auth=createClient(url,anon,{global:{headers:{Authorization:"Bearer "+token}}});const {data:{user},error:authError}=await auth.auth.getUser();if(authError||!user)throw new Error("Invalid session");actorId=user.id;
   const orgId=String(body.organization_id||"");if(!orgId)throw new Error("Organization is required");
   const {data:membership,error:memberError}=await db.from("organization_members").select("role").eq("organization_id",orgId).eq("user_id",user.id).maybeSingle();
   if(memberError)throw memberError;if(!membership||!["owner","admin","manager","operator"].includes(membership.role))throw new Error("Insufficient organization permissions");const {data:canRun,error:permissionError}=await db.rpc("has_org_permission_for_user",{_organization_id:orgId,_user_id:user.id,_permission:"automation.run"});if(permissionError)throw permissionError;if(!canRun)throw new Error("Your member permissions do not allow running automations");
   orgIds=[orgId];
  }
  const summary:any[]=[];const now=new Date(),day=now.toISOString().slice(0,10);
  for(const orgId of orgIds){
   currentOrg=orgId;const runKey=isCron?"scheduled:"+day:"manual:"+actorId+":"+Date.now();
   const {data:run,error:re}=await db.from("automation_runs").upsert({organization_id:orgId,status:"running",started_at:now.toISOString(),idempotency_key:runKey},{onConflict:"organization_id,idempotency_key",ignoreDuplicates:true}).select("id").maybeSingle();
   if(re)throw re;let activeRun=run;if(!activeRun){const {data:prior,error:priorError}=await db.from("automation_runs").select("id,status").eq("organization_id",orgId).eq("idempotency_key",runKey).maybeSingle();if(priorError)throw priorError;if(prior?.status==="failed"){const {data:retry,error:retryError}=await db.from("automation_runs").update({status:"running",started_at:now.toISOString(),finished_at:null,error_summary:null}).eq("organization_id",orgId).eq("id",prior.id).select("id").single();if(retryError)throw retryError;activeRun=retry}else{summary.push({organization_id:orgId,skipped:"already processed"});continue}}currentRun=activeRun.id;
   const {data:snapshot,error:snapErr}=await db.from("workspace_snapshots").select("payload").eq("organization_id",orgId).maybeSingle();if(snapErr)throw snapErr;
   if(!snapshot?.payload){await db.from("automation_runs").update({status:"failed",finished_at:new Date().toISOString(),error_summary:"No cloud workspace snapshot"}).eq("organization_id",orgId).eq("id",activeRun.id);currentRun=null;summary.push({organization_id:orgId,skipped:"no cloud workspace snapshot"});continue}
   const payload=snapshot.payload,products=Array.isArray(payload.products)?payload.products:[],suppliers=Array.isArray(payload.suppliers)?payload.suppliers:[],orders=Array.isArray(payload.purchaseOrders)?payload.purchaseOrders:[],settings=payload.automationSettings||{};
   const enabled={replenishment:settings.replenishment!==false,lateOrders:settings.lateOrders!==false,supplierRisk:settings.supplierRisk!==false,excessStock:settings.excessStock!==false,dataQuality:settings.dataQuality!==false,serviceTasks:settings.serviceTasks!==false,serviceReceivables:settings.serviceReceivables!==false,serviceDeadlines:settings.serviceDeadlines!==false};
   const supplierByName=new Map<string,any>(suppliers.map((s:any):[string,any]=>[String(s.name||"").trim().toLowerCase(),s]));
   // Keep old active tasks in the dedupe set indefinitely, while recently
   // closed tasks suppress immediate re-opening for seven days. Page through
   // the complete matching set so a large organization cannot silently lose
   // dedupe coverage at PostgREST's default row limit.
   const dedupeSince=new Date(Date.now()-7*86400000).toISOString();
   const dedupeTasks:any[]=[];
   for(let offset=0;;offset+=500){
    const {data:page,error:taskErr}=await db.from("automation_tasks")
     .select("task_type,evidence,status,created_at")
     .eq("organization_id",orgId)
     .or("status.in.(pending,approved,in_progress),created_at.gte."+dedupeSince)
     .order("created_at",{ascending:false})
     .range(offset,offset+499);
    if(taskErr)throw taskErr;
    dedupeTasks.push(...(page||[]));
    if((page||[]).length<500)break;
   }
   const dedupeIndex=buildAutomationTaskDedupeIndex(dedupeTasks);
   const exists=(type:string,key:string)=>hasAutomationTaskDuplicate(dedupeIndex,type,key);
   const tasks:any[]=[];let scanned=0;
   for(const p of products){
    scanned++;const sku=String(p.sku||"").trim(),localKey=String(p.id??sku);if(!sku)continue;
    const supplier=supplierByName.get(String(p.supplier||"").trim().toLowerCase());
    const stock=n(p.stock),incoming=n(p.incoming),daily=Math.max(0,n(p.daily)),lead=Math.max(0,n(p.lead)>0?n(p.lead):n(supplier?.lead)),buffer=Math.max(0,n(p.buffer)),cover=daily>0?stock/daily:Infinity,point=daily*(lead+buffer),qty=Math.max(0,Math.ceil(daily*(lead+buffer+7)-stock-incoming));
    if(enabled.replenishment&&daily>0&&(cover<=lead||stock+incoming<=point)&&qty>0&&!exists("replenishment",localKey)){
     tasks.push({organization_id:orgId,run_id:activeRun.id,task_type:"replenishment",entity_type:"product",entity_id:null,title:"Revisar reposición · "+sku,evidence:{local_key:localKey,sku,product_name:p.name||sku,stock,incoming,daily_demand:daily,lead_time_days:lead,safety_buffer_days:buffer,coverage_days:Number.isFinite(cover)?cover:null,source:"workspace_snapshot"},proposed_action:{action:"prepare_purchase_order",quantity:qty,approval_required:true},priority:cover<=lead?"critical":"high",status:"pending",idempotency_key:day+":replenishment:"+localKey});
    }
    if(enabled.excessStock&&daily>0&&cover>90&&!exists("excess_stock",localKey)){
     tasks.push({organization_id:orgId,run_id:activeRun.id,task_type:"excess_stock",entity_type:"product",entity_id:null,title:"Revisar exceso de inventario · "+sku,evidence:{local_key:localKey,sku,product_name:p.name||sku,stock,daily_demand:daily,coverage_days:cover,inventory_value:stock*n(p.cost)},proposed_action:{action:"review_replenishment_parameters",approval_required:true},priority:"normal",status:"pending",idempotency_key:day+":excess:"+localKey});
    }
    if(enabled.dataQuality){const missing:string[]=[];if(!supplier)missing.push("valid_supplier");if(!(n(p.lead)>0||n(supplier?.lead)>0))missing.push("lead_time");if(missing.length&&!exists("data_quality",localKey)){tasks.push({organization_id:orgId,run_id:activeRun.id,task_type:"data_quality",entity_type:"product",entity_id:null,title:"Completar ficha operativa · "+sku,evidence:{local_key:localKey,sku,product_name:p.name||sku,missing_fields:missing,source:"workspace_snapshot"},proposed_action:{action:"complete_product_data",fields:missing,approval_required:true},priority:"normal",status:"pending",idempotency_key:day+":data-quality:"+localKey});}}
   }
   if(enabled.supplierRisk)for(const supplier of suppliers){
    const reliability=n(supplier.reliability),ordersCount=n(supplier.orders),late=n(supplier.late),localKey=String(supplier.id??supplier.name);
    if(ordersCount>=3&&reliability>0&&reliability<80&&!exists("supplier_declared_risk",localKey)){
     tasks.push({organization_id:orgId,run_id:activeRun.id,task_type:"supplier_declared_risk",entity_type:"supplier",entity_id:null,title:"Revisar fiabilidad de proveedor · "+String(supplier.name||"Proveedor"),evidence:{local_key:localKey,supplier_name:supplier.name,declared_reliability:reliability,orders:ordersCount,late_orders:late,metric_note:"Datos registrados en el espacio de trabajo; comprobar que son métricas observadas."},proposed_action:{action:"review_supplier_record",approval_required:true},priority:reliability<65?"high":"normal",status:"pending",idempotency_key:day+":supplier:"+localKey});
    }
   }
   if(enabled.lateOrders)for(const order of orders){
    scanned++;const remaining=Math.max(0,n(order.quantity)-n(order.acceptedQty??order.receivedQty));const expectedDate=String(order.expectedDate||"").slice(0,10);const localKey=String(order.id??order.orderRef);
    if(remaining>0&&expectedDate&&expectedDate<day&&!exists("late_order_followup",localKey)){
     const supplier=supplierByName.get(String(order.supplier||"").trim().toLowerCase());const email=String(supplier?.contact||"").includes("@")?String(supplier.contact).trim():"";
     tasks.push({organization_id:orgId,run_id:activeRun.id,task_type:"late_order_followup",entity_type:"purchase_order",entity_id:null,title:"Seguimiento de entrega · "+String(order.orderRef||"Pedido"),evidence:{local_key:localKey,order_reference:order.orderRef,sku:order.sku,product_name:order.productName,supplier_name:order.supplier,supplier_email:email,expected_date:expectedDate,units_outstanding:remaining},proposed_action:{action:"draft_supplier_followup",approval_required:true,subject:"Seguimiento de entrega · "+String(order.orderRef||"Pedido"),body:"Hola,\n\nEstamos revisando el estado del pedido "+String(order.orderRef||"")+" previsto para el "+expectedDate+". ¿Podéis confirmarnos la nueva fecha estimada de entrega y si existe alguna incidencia?\n\nGracias."},priority:"high",status:"pending",idempotency_key:day+":late:"+localKey});
    }
   }
   const serviceResult=buildServiceAutomationTasks({organizationId:orgId,runId:activeRun.id,day,payload,exists,enabled});
   tasks.push(...serviceResult.tasks);scanned+=serviceResult.scanned;
   const {data:usageReservation,error:usageError}=await db.rpc("reserve_automation_run_usage",{_organization_id:orgId,_run_id:activeRun.id,_task_count:tasks.length});if(usageError)throw usageError;
   const usageDecision=evaluateAutomationUsageReservation(usageReservation);if(!usageDecision.allowed)throw new Error(usageDecision.reason);
   let created=0;if(tasks.length){const {data:inserted,error:ie}=await db.from("automation_tasks").upsert(tasks,{onConflict:"organization_id,idempotency_key",ignoreDuplicates:true}).select("id");if(ie)throw ie;created=inserted?.length||0}
   const {error:ue}=await db.from("automation_runs").update({status:"succeeded",finished_at:new Date().toISOString(),scanned_count:scanned,created_task_count:created}).eq("organization_id",orgId).eq("id",activeRun.id);if(ue)throw ue;currentRun=null;
   summary.push({organization_id:orgId,scanned,created,enabled,usage:usageDecision.usage});
  }
  return json({ok:true,organizations:summary.length,summary},200,headers);
 }catch(e){if(currentOrg&&currentRun)await db.from("automation_runs").update({status:"failed",finished_at:new Date().toISOString(),error_summary:String(e instanceof Error?e.message:e).slice(0,500)}).eq("organization_id",currentOrg).eq("id",currentRun);console.error("STOCKPULSE automation scheduler:",e);return json({error:e instanceof Error?e.message:"Unexpected error"},500,headers)}
});
