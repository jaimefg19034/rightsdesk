import { createClient } from "npm:@supabase/supabase-js@2";
const cors=(origin:string)=>({"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"});
const json=(body:unknown,status=200,headers:Record<string,string>={})=>Response.json(body,{status,headers});
Deno.serve(async req=>{
 const appUrl=Deno.env.get("APP_BASE_URL")||"",origin=req.headers.get("origin")||"";
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors(appUrl||origin)});
 if(req.method!=="POST")return json({error:"Method not allowed"},405,{...cors(appUrl||origin),"Allow":"POST, OPTIONS"});
 let admin:any=null,organizationId:string|null=null,taskId:string|null=null,claimed=false;
 try{
  const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),resend=Deno.env.get("RESEND_API_KEY"),from=Deno.env.get("FROM_EMAIL");
  if(!url||!anon||!service||!resend||!from)throw new Error("Email delivery is not configured on the server");
  const token=(req.headers.get("Authorization")||"").replace(/^Bearer\\s+/i,"");if(!token)throw new Error("Authentication required");
  const auth=createClient(url,anon,{global:{headers:{Authorization:"Bearer "+token}}});const {data:{user},error:ae}=await auth.auth.getUser();if(ae||!user)throw new Error("Invalid session");
  admin=createClient(url,service);
  const input=await req.json();organizationId=String(input.organization_id||"");taskId=String(input.task_id||"");
  if(!organizationId||!taskId)throw new Error("Organization and task are required");
  const {data:m,error:me}=await admin.from("organization_members").select("role").eq("organization_id",organizationId).eq("user_id",user.id).maybeSingle();if(me)throw me;if(!m||!["owner","admin","manager","operator"].includes(m.role))throw new Error("Insufficient permissions");
  const {data:task,error:te}=await admin.from("automation_tasks").select("id,task_type,status,evidence,proposed_action,title").eq("organization_id",organizationId).eq("id",taskId).single();if(te)throw te;
  if(task.status!=="approved"||task.task_type!=="late_order_followup")throw new Error("Only an approved late-delivery follow-up task can send an email");
  const supplierEmail=String(task.evidence?.supplier_email||"").trim();if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(supplierEmail))throw new Error("The supplier email is missing or invalid in the approved task evidence");
  const supplierName=String(task.evidence?.supplier_name||"supplier");
  const body=String(input.text||task.proposed_action?.body||"").trim(),title=String(input.subject||task.proposed_action?.subject||task.title).trim();if(body.length<10||body.length>8000||title.length<3||title.length>180)throw new Error("Invalid email subject or body");
  const {data:lock,error:lockError}=await admin.from("automation_tasks").update({status:"in_progress"}).eq("organization_id",organizationId).eq("id",taskId).eq("status","approved").select("id").maybeSingle();
  if(lockError)throw lockError;if(!lock)throw new Error("This follow-up is already being processed or has already been sent");claimed=true;
  let providerResult:any;
  try{
   const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+resend,"Content-Type":"application/json","Idempotency-Key":"stockpulse-task-"+taskId},body:JSON.stringify({from,to:[supplierEmail],subject:title,text:body})});
   providerResult=await response.json().catch(()=>({}));if(!response.ok)throw new Error(providerResult.message||"Email provider rejected the message");
  }catch(sendError){
   const {error:resetError}=await admin.from("automation_tasks").update({status:"approved"}).eq("organization_id",organizationId).eq("id",taskId).eq("status","in_progress");
   if(resetError)console.error("STOCKPULSE email: unable to release task after provider failure",resetError);
   claimed=false;
   throw sendError;
  }
  const sentAt=new Date().toISOString();
  const nextEvidence={...(task.evidence||{}),email_sent_at:sentAt,email_provider:"resend",email_provider_id:providerResult.id||null,email_recipient:supplierEmail,email_subject:title};
  const {data:completed,error:completeError}=await admin.from("automation_tasks").update({status:"completed",completed_at:sentAt,evidence:nextEvidence}).eq("organization_id",organizationId).eq("id",taskId).eq("status","in_progress").select("id").maybeSingle();
  if(completeError||!completed){
   console.error("STOCKPULSE email delivered but task completion could not be persisted",completeError||"Task state changed");
   return json({ok:true,delivered:true,tracking_warning:true,message:"El proveedor ha recibido el correo, pero no se pudo actualizar el estado de la tarea. No vuelvas a enviarlo; revisa el registro."},200,cors(appUrl||origin));
  }
  const {error:eventError}=await admin.from("activity_events").insert({organization_id:organizationId,actor_id:user.id,event_type:"supplier_email_sent",entity_type:"automation_task",entity_id:taskId,summary:"Approved follow-up email sent to "+supplierName,metadata:{task_id:taskId,email_id:providerResult.id||null,recipient:supplierEmail}});
  if(eventError){
   console.error("STOCKPULSE email activity event failed",eventError);
   return json({ok:true,delivered:true,tracking_warning:true,message:"Correo enviado y tarea completada; no se pudo guardar el evento de actividad."},200,cors(appUrl||origin));
  }
  return json({ok:true,delivered:true,id:providerResult.id||null},200,cors(appUrl||origin));
 }catch(e){
  console.error("STOCKPULSE supplier email:",e);
  return json({error:e instanceof Error?e.message:"Unexpected error",task_locked:claimed},400,cors(appUrl||origin));
 }
});
