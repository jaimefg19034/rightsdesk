import { createClient } from "npm:@supabase/supabase-js@2";
const allowedOrigin=Deno.env.get("APP_BASE_URL")||"*";
const corsHeaders={"Access-Control-Allow-Origin":allowedOrigin,"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:corsHeaders});
const n=(v:unknown)=>Number.isFinite(Number(v))?Number(v):0;
const decode64=(value:string)=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
async function decryptIntegrationSecret(ciphertext:string){
 const [version,ivText,dataText]=ciphertext.split(".");
 if(version!=="v1"||!ivText||!dataText)throw new Error("Unsupported integration credential format");
 const raw=Deno.env.get("INTEGRATION_ENCRYPTION_KEY")||"",bytes=decode64(raw);
 if(bytes.length!==32)throw new Error("INTEGRATION_ENCRYPTION_KEY is missing or invalid");
 const key=await crypto.subtle.importKey("raw",bytes,"AES-GCM",false,["decrypt"]);
 const clear=await crypto.subtle.decrypt({name:"AES-GCM",iv:decode64(ivText)},key,decode64(dataText));
 return JSON.parse(new TextDecoder().decode(clear));
}
async function notifySlackForNewTasks(db:any,orgId:string,runId:string,tasks:any[],created:number){
 if(created<=0)return {status:"not_needed"};
 try{
  const {data:connections,error}=await db.from("integration_connections").select("id,display_name").eq("organization_id",orgId).eq("provider","slack").eq("status","connected").limit(1);
  if(error)throw error;
  const connection=connections?.[0];if(!connection)return {status:"not_connected"};
  const {data:stored,error:secretError}=await db.from("integration_credentials").select("secret_ciphertext").eq("organization_id",orgId).eq("connection_id",connection.id).single();
  if(secretError)throw secretError;
  const secret=await decryptIntegrationSecret(stored.secret_ciphertext),webhook=new URL(String(secret.webhook_url||""));
  if(webhook.protocol!=="https:"||webhook.hostname!=="hooks.slack.com"||!webhook.pathname.startsWith("/services/"))throw new Error("Invalid Slack webhook destination");
  const priority=(t:any)=>String(t.priority||"").toUpperCase();
  const lines=tasks.slice(0,8).map((t:any)=>"• ["+priority(t)+"] "+String(t.title||"Excepción operativa").slice(0,180));
  const message="*STOCKPULSE · "+created+" nueva"+(created===1?" excepción":"s excepciones")+" operativa"+(created===1?"":"s")+"*\n"+lines.join("\n")+(created>8?"\n• Y "+(created-8)+" más.":"")+"\nRevisa la cola de trabajo en STOCKPULSE antes de ejecutar acciones.";
  const response=await fetch(webhook,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:message}),redirect:"error",signal:AbortSignal.timeout(12000)});
  const body=await response.text();if(!response.ok||body!=="ok")throw new Error("Slack returned HTTP "+response.status);
  const now=new Date().toISOString();
  await db.from("integration_connections").update({last_synced_at:now,last_error:null,updated_at:now}).eq("organization_id",orgId).eq("id",connection.id);
  await db.from("activity_events").insert({organization_id:orgId,actor_id:null,event_type:"integration_notification_sent",entity_type:"integration_connection",entity_id:connection.id,summary:"Slack recibió "+created+" nuevas excepciones operativas",metadata:{provider:"slack",run_id:runId,tasks_created:created}});
  return {status:"sent",provider:"slack"};
 }catch(error){
  const message=error instanceof Error?error.message:"Slack notification failed";
  console.error("STOCKPULSE Slack notification:",message);
  return {status:"failed",message:message.slice(0,240)};
 }
}


async function notifyTeamsForNewTasks(db:any,orgId:string,runId:string,tasks:any[],created:number){
 if(created<=0)return {status:"not_needed"};
 try{
  const {data:connections,error}=await db.from("integration_connections").select("id,display_name").eq("organization_id",orgId).eq("provider","microsoft_teams").eq("status","connected").limit(1);
  if(error)throw error;
  const connection=connections?.[0];if(!connection)return {status:"not_connected"};
  const {data:stored,error:secretError}=await db.from("integration_credentials").select("secret_ciphertext").eq("organization_id",orgId).eq("connection_id",connection.id).single();
  if(secretError)throw secretError;
  const secret=await decryptIntegrationSecret(stored.secret_ciphertext),webhook=new URL(String(secret.webhook_url||""));
  if(webhook.protocol!=="https:"||!(webhook.hostname==="webhook.office.com"||webhook.hostname.endsWith(".webhook.office.com")||webhook.hostname==="logic.azure.com"||webhook.hostname.endsWith(".logic.azure.com")))throw new Error("Invalid Microsoft Teams webhook destination");
  const priority=(t:any)=>String(t.priority||"").toUpperCase();
  const lines=tasks.slice(0,8).map((t:any)=>"• ["+priority(t)+"] "+String(t.title||"Excepción operativa").slice(0,160));
  const message="STOCKPULSE · "+created+" nueva"+(created===1?" excepción":"s excepciones")+" operativa"+(created===1?"":"s")+"\\n"+lines.join("\\n")+(created>8?"\\n• Y "+(created-8)+" más.":"")+"\\nRevisa la cola de trabajo en STOCKPULSE antes de ejecutar acciones.";
  const response=await fetch(webhook,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:message}),redirect:"error",signal:AbortSignal.timeout(12000)});
  const body=await response.text();if(!response.ok)throw new Error("Microsoft Teams returned HTTP "+response.status+" "+body.slice(0,100));
  const now=new Date().toISOString();
  await db.from("integration_connections").update({last_synced_at:now,last_error:null,updated_at:now}).eq("organization_id",orgId).eq("id",connection.id);
  await db.from("activity_events").insert({organization_id:orgId,actor_id:null,event_type:"integration_notification_sent",entity_type:"integration_connection",entity_id:connection.id,summary:"Microsoft Teams recibió "+created+" nuevas excepciones operativas",metadata:{provider:"microsoft_teams",run_id:runId,tasks_created:created}});
  return {status:"sent",provider:"microsoft_teams"};
 }catch(error){
  const message=error instanceof Error?error.message:"Microsoft Teams notification failed";
  console.error("STOCKPULSE Teams notification:",message);
  return {status:"failed",message:message.slice(0,240)};
 }
}

Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:corsHeaders});
 if(req.method!=="POST")return new Response("Method not allowed",{status:405,headers:{...corsHeaders,"Allow":"POST, OPTIONS"}});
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
   if(memberError)throw memberError;if(!membership||!["owner","admin","manager","operator"].includes(membership.role))throw new Error("Insufficient organization permissions");
   orgIds=[orgId];
  }
  const summary:any[]=[];const now=new Date(),day=now.toISOString().slice(0,10);
  for(const orgId of orgIds){
   currentOrg=orgId;const runKey=isCron?"scheduled:"+day:"manual:"+actorId+":"+Date.now();
   const {data:run,error:re}=await db.from("automation_runs").upsert({organization_id:orgId,status:"running",started_at:now.toISOString(),idempotency_key:runKey},{onConflict:"organization_id,idempotency_key",ignoreDuplicates:true}).select("id").maybeSingle();
   if(re)throw re;let activeRun=run;if(!activeRun){const {data:prior,error:priorError}=await db.from("automation_runs").select("id,status,started_at").eq("organization_id",orgId).eq("idempotency_key",runKey).maybeSingle();if(priorError)throw priorError;const staleRunning=prior?.status==="running"&&now.getTime()-new Date(prior.started_at||0).getTime()>15*60*1000;if(prior?.status==="failed"||staleRunning){let retryQuery=db.from("automation_runs").update({status:"running",started_at:now.toISOString(),finished_at:null,error_summary:null}).eq("organization_id",orgId).eq("id",prior.id).eq("status",prior.status);if(prior.started_at)retryQuery=retryQuery.eq("started_at",prior.started_at);const {data:retry,error:retryError}=await retryQuery.select("id").maybeSingle();if(retryError)throw retryError;if(retry)activeRun=retry;else{summary.push({organization_id:orgId,skipped:"already claimed by another runner"});continue}}else{summary.push({organization_id:orgId,skipped:"already processed"});continue}}currentRun=activeRun.id;
   const {data:snapshot,error:snapErr}=await db.from("workspace_snapshots").select("payload").eq("organization_id",orgId).maybeSingle();if(snapErr)throw snapErr;
   if(!snapshot?.payload){await db.from("automation_runs").update({status:"failed",finished_at:new Date().toISOString(),error_summary:"No cloud workspace snapshot"}).eq("organization_id",orgId).eq("id",activeRun.id);currentRun=null;summary.push({organization_id:orgId,skipped:"no cloud workspace snapshot"});continue}
   const payload=snapshot.payload,products=Array.isArray(payload.products)?payload.products:[],suppliers=Array.isArray(payload.suppliers)?payload.suppliers:[],orders=Array.isArray(payload.purchaseOrders)?payload.purchaseOrders:[],settings=payload.automationSettings||{};
   const enabled={replenishment:settings.replenishment!==false,lateOrders:settings.lateOrders!==false,supplierRisk:settings.supplierRisk!==false,excessStock:settings.excessStock!==false,dataQuality:settings.dataQuality!==false};
   const setting=(key:string,fallback:number,min:number,max:number)=>Math.min(max,Math.max(min,Number.isFinite(Number(settings[key]))?Number(settings[key]):fallback));
   const replenishmentReviewDays=setting("replenishmentReviewDays",7,0,30),excessCoverageDays=setting("excessCoverageDays",90,30,365),supplierReliabilityThreshold=setting("supplierReliabilityThreshold",80,50,99.9),supplierMinOrders=setting("supplierMinOrders",3,1,1000),supplierLateRatioThreshold=setting("supplierLateRatioThreshold",0.2,0,1),lateGraceDays=setting("lateGraceDays",0,0,30),lateCutoff=new Date(Date.now()-lateGraceDays*86400000).toISOString().slice(0,10);
   const supplierByName=new Map<string,any>(suppliers.map((s:any):[string,any]=>[String(s.name||"").trim().toLowerCase(),s]));
   const dedupeSince=new Date(Date.now()-7*86400000).toISOString();
   const openTasks:any[]=[],recentlyResolvedTasks:any[]=[];
   for(let offset=0;offset<100000;offset+=1000){
    const {data:page,error:pageError}=await db.from("automation_tasks").select("task_type,evidence,status,created_at").eq("organization_id",orgId).in("status",["pending","approved","in_progress"]).order("created_at",{ascending:false}).range(offset,offset+999);
    if(pageError)throw pageError;openTasks.push(...(page||[]));if(!page||page.length<1000)break;
   }
   for(let offset=0;offset<100000;offset+=1000){
    const {data:page,error:pageError}=await db.from("automation_tasks").select("task_type,evidence,status,created_at").eq("organization_id",orgId).in("status",["completed","dismissed"]).gte("created_at",dedupeSince).order("created_at",{ascending:false}).range(offset,offset+999);
    if(pageError)throw pageError;recentlyResolvedTasks.push(...(page||[]));if(!page||page.length<1000)break;
   }
   const exists=(type:string,key:string)=>[...openTasks,...recentlyResolvedTasks].some((t:any)=>t.task_type===type&&String(t.evidence?.local_key||"")===key);
   const tasks:any[]=[];let scanned=0;
   for(const p of products){
    scanned++;const sku=String(p.sku||"").trim(),localKey=String(p.id??sku);if(!sku)continue;
    const supplier=supplierByName.get(String(p.supplier||"").trim().toLowerCase());
    const stock=n(p.stock),incoming=n(p.incoming),daily=Math.max(0,n(p.daily)),lead=Math.max(0,n(p.lead)>0?n(p.lead):n(supplier?.lead)),buffer=Math.max(0,n(p.buffer)),cover=daily>0?stock/daily:Infinity,point=daily*(lead+buffer),qty=Math.max(0,Math.ceil(daily*(lead+buffer+replenishmentReviewDays)-stock-incoming));
    if(enabled.replenishment&&daily>0&&(cover<=lead||stock+incoming<=point)&&qty>0&&!exists("replenishment",localKey)){
     tasks.push({organization_id:orgId,run_id:activeRun.id,task_type:"replenishment",entity_type:"product",entity_id:null,title:"Revisar reposición · "+sku,evidence:{local_key:localKey,sku,product_name:p.name||sku,stock,incoming,daily_demand:daily,lead_time_days:lead,safety_buffer_days:buffer,coverage_days:Number.isFinite(cover)?cover:null,source:"workspace_snapshot"},proposed_action:{action:"prepare_purchase_order",quantity:qty,approval_required:true},priority:cover<=lead?"critical":"high",status:"pending",idempotency_key:day+":replenishment:"+localKey});
    }
    if(enabled.excessStock&&daily>0&&cover>excessCoverageDays&&!exists("excess_stock",localKey)){
     tasks.push({organization_id:orgId,run_id:activeRun.id,task_type:"excess_stock",entity_type:"product",entity_id:null,title:"Revisar exceso de inventario · "+sku,evidence:{local_key:localKey,sku,product_name:p.name||sku,stock,daily_demand:daily,coverage_days:cover,inventory_value:stock*n(p.cost)},proposed_action:{action:"review_replenishment_parameters",approval_required:true},priority:"normal",status:"pending",idempotency_key:day+":excess:"+localKey});
    }
    if(enabled.dataQuality){const missing:string[]=[];if(!supplier)missing.push("valid_supplier");if(!(n(p.lead)>0||n(supplier?.lead)>0))missing.push("lead_time");if(missing.length&&!exists("data_quality",localKey)){tasks.push({organization_id:orgId,run_id:activeRun.id,task_type:"data_quality",entity_type:"product",entity_id:null,title:"Completar ficha operativa · "+sku,evidence:{local_key:localKey,sku,product_name:p.name||sku,missing_fields:missing,source:"workspace_snapshot"},proposed_action:{action:"complete_product_data",fields:missing,approval_required:true},priority:"normal",status:"pending",idempotency_key:day+":data-quality:"+localKey});}}
   }
   if(enabled.supplierRisk)for(const supplier of suppliers){
    const reliability=n(supplier.reliability),ordersCount=n(supplier.orders),late=n(supplier.late),localKey=String(supplier.id??supplier.name);
    if(ordersCount>=supplierMinOrders&&reliability>0&&(reliability<supplierReliabilityThreshold||(ordersCount>0&&late/ordersCount>=supplierLateRatioThreshold))&&!exists("supplier_declared_risk",localKey)){
     tasks.push({organization_id:orgId,run_id:activeRun.id,task_type:"supplier_declared_risk",entity_type:"supplier",entity_id:null,title:"Revisar fiabilidad de proveedor · "+String(supplier.name||"Proveedor"),evidence:{local_key:localKey,supplier_name:supplier.name,declared_reliability:reliability,orders:ordersCount,late_orders:late,metric_note:"Datos registrados en el espacio de trabajo; comprobar que son métricas observadas."},proposed_action:{action:"review_supplier_record",approval_required:true},priority:reliability<65?"high":"normal",status:"pending",idempotency_key:day+":supplier:"+localKey});
    }
   }
   if(enabled.lateOrders)for(const order of orders){
    scanned++;const remaining=Math.max(0,n(order.quantity)-n(order.acceptedQty??order.receivedQty));const expectedDate=String(order.expectedDate||"").slice(0,10);const localKey=String(order.id??order.orderRef);
    if(remaining>0&&expectedDate&&expectedDate<lateCutoff&&!exists("late_order_followup",localKey)){
     const supplier=supplierByName.get(String(order.supplier||"").trim().toLowerCase());const email=String(supplier?.contact||"").includes("@")?String(supplier.contact).trim():"";
     tasks.push({organization_id:orgId,run_id:activeRun.id,task_type:"late_order_followup",entity_type:"purchase_order",entity_id:null,title:"Seguimiento de entrega · "+String(order.orderRef||"Pedido"),evidence:{local_key:localKey,order_reference:order.orderRef,sku:order.sku,product_name:order.productName,supplier_name:order.supplier,supplier_email:email,expected_date:expectedDate,units_outstanding:remaining},proposed_action:{action:"draft_supplier_followup",approval_required:true,subject:"Seguimiento de entrega · "+String(order.orderRef||"Pedido"),body:"Hola,\n\nEstamos revisando el estado del pedido "+String(order.orderRef||"")+" previsto para el "+expectedDate+". ¿Podéis confirmarnos la nueva fecha estimada de entrega y si existe alguna incidencia?\n\nGracias."},priority:"high",status:"pending",idempotency_key:day+":late:"+localKey});
    }
   }
   let created=0,insertedTasks:any[]=[];if(tasks.length){const {data:inserted,error:ie}=await db.from("automation_tasks").upsert(tasks,{onConflict:"organization_id,idempotency_key",ignoreDuplicates:true}).select("id,title,priority,task_type");if(ie)throw ie;insertedTasks=inserted||[];created=insertedTasks.length}
   const notification=await notifySlackForNewTasks(db,orgId,activeRun.id,insertedTasks,created);const teamsNotification=await notifyTeamsForNewTasks(db,orgId,activeRun.id,insertedTasks,created);
   const {error:ue}=await db.from("automation_runs").update({status:"succeeded",finished_at:new Date().toISOString(),scanned_count:scanned,created_task_count:created}).eq("organization_id",orgId).eq("id",activeRun.id);if(ue)throw ue;currentRun=null;
   summary.push({organization_id:orgId,scanned,created,enabled,thresholds:{replenishmentReviewDays,excessCoverageDays,supplierReliabilityThreshold,supplierMinOrders,supplierLateRatioThreshold,lateGraceDays},notification,teamsNotification});
  }
  return json({ok:true,organizations:summary.length,summary});
 }catch(e){if(currentOrg&&currentRun)await db.from("automation_runs").update({status:"failed",finished_at:new Date().toISOString(),error_summary:String(e instanceof Error?e.message:e).slice(0,500)}).eq("organization_id",currentOrg).eq("id",currentRun);console.error("STOCKPULSE automation scheduler:",e);return json({error:e instanceof Error?e.message:"Unexpected error"},500)}
});
