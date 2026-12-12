import { buildExecutionIdempotencyKey, classifyProviderOutcome, isExecutionRetryBlocked } from "./execution-policy.mjs";
import { prepareAutomationExecution } from "../_shared/automation-execution.mjs";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors=(origin:string)=>({
 "Access-Control-Allow-Origin":origin,
 "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type",
 "Access-Control-Allow-Methods":"POST, OPTIONS",
 "Vary":"Origin"
});
const json=(body:unknown,status:number,headers:Record<string,string>)=>Response.json(body,{status,headers});
const sha256=async(value:string)=>{
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
 return Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,"0")).join("");
};

Deno.serve(async req=>{
 const appUrl=Deno.env.get("APP_BASE_URL")||"",origin=req.headers.get("origin")||"";
 const allowedOrigin=appUrl?new URL(appUrl).origin:"";
 const originAllowed=!origin||!!allowedOrigin&&origin===allowedOrigin;
 const headers=cors(origin&&originAllowed?origin:allowedOrigin||"null");
 if(!originAllowed)return json({error:"Origin not allowed"},403,headers);
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return json({error:"Method not allowed"},405,headers);

 try{
  const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!;
  const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,resend=Deno.env.get("RESEND_API_KEY")!;
  const from=Deno.env.get("FROM_EMAIL")!;
  const token=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
  if(!token)throw new Error("Authentication required");

  const auth=createClient(url,anon,{global:{headers:{Authorization:"Bearer "+token}}});
  const {data:{user},error:authError}=await auth.auth.getUser();
  if(authError||!user)throw new Error("Invalid session");

  const body=await req.json();
  const organization_id=String(body.organization_id||"");
  const task_id=String(body.task_id||"");
  if(!organization_id||!task_id)throw new Error("Organization and task are required");

  const admin=createClient(url,service);
  const {data:membership,error:membershipError}=await admin.from("organization_members")
   .select("role").eq("organization_id",organization_id).eq("user_id",user.id).maybeSingle();
  if(membershipError)throw membershipError;
  if(!membership)
   throw new Error("Insufficient organization permissions");

  const {data:task,error:taskError}=await admin.from("automation_tasks")
   .select("id,task_type,status,evidence,proposed_action,title")
   .eq("organization_id",organization_id).eq("id",task_id).single();
  if(taskError)throw taskError;
  const {data:approval,error:approvalError}=await admin.from("automation_task_decisions")
   .select("id,decision").eq("organization_id",organization_id).eq("task_id",task_id)
   .eq("decision","approved").maybeSingle();
  if(approvalError)throw approvalError;
  const supplierEmail=String(task.evidence?.supplier_email||"").trim();
  const supplierName=String(task.evidence?.supplier_name||"supplier");
  // The approved proposal is the source of truth. Never let the browser
  // replace recipient, subject or body after a manager has approved the task.
  const emailText=String(task.proposed_action?.body||"").trim();
  const subject=String(task.proposed_action?.subject||task.title||"").trim();

  // The shared engine validates authorization, the versioned action contract,
  // risk metadata and replay prerequisites before any provider side effect.
  const idempotencyKey=buildExecutionIdempotencyKey(task.id,"send_supplier_email");
  const requestHash=await sha256(JSON.stringify({organization_id,task_id,action_type:"send_supplier_email",version:1,recipient:supplierEmail,subject,text:emailText}));
  const executionPlan=prepareAutomationExecution({
   actionType:"send_supplier_email",taskType:task.task_type,role:membership.role,
   taskStatus:task.status,hasApprovedDecision:Boolean(approval?.id),
   idempotencyKey,requestHash,
   payload:{recipient:supplierEmail,subject,text:emailText}
  });
  if(!executionPlan.allowed)throw new Error(executionPlan.reason||"Automation execution was denied");
  const recipient=executionPlan.payload.recipient;
  const approvedSubject=executionPlan.payload.subject;
  const approvedText=executionPlan.payload.text;
  // Claim the task and reserve its idempotency key in one database transaction.
  // This prevents two concurrent requests from both dispatching the same email.
  const {data:claimResult,error:claimError}=await admin.rpc("claim_automation_action_execution",{
   _organization_id:organization_id,_task_id:task_id,_actor_id:user.id,
   _action_type:"send_supplier_email",_idempotency_key:idempotencyKey,_request_hash:requestHash
  });
  if(claimError){
   const {data:prior,error:priorError}=await admin.from("automation_action_executions")
    .select("id,status,provider_reference,error_summary,started_at")
    .eq("organization_id",organization_id).eq("idempotency_key",idempotencyKey).maybeSingle();
   if(priorError)throw priorError;
   if(prior&&isExecutionRetryBlocked(prior.status)){
    return json({
     error:"This action already has an execution record and will not be sent again automatically.",
     execution_id:prior.id,execution_status:prior.status,
     provider_reference:prior.provider_reference||null
    },409,headers);
   }
   if(/not approved|permission|membership|not found|unsupported action/i.test(claimError.message||"")){
    return json({error:"The task is no longer eligible for execution.",details:claimError.message},409,headers);
   }
   throw claimError;
  }
  const executionId=String(claimResult?.execution_id||"");
  if(!executionId)throw new Error("The database did not return an execution claim");

  let response:Response;
  try{
   response=await fetch("https://api.resend.com/emails",{
    method:"POST",
    headers:{"Authorization":"Bearer "+resend,"Content-Type":"application/json"},
    body:JSON.stringify({from,to:[recipient],subject:approvedSubject,text:approvedText})
   });
  }catch(sendError){
   const message=sendError instanceof Error?sendError.message:"Network failure while contacting email provider";
   await admin.from("automation_action_executions").update({
    status:classifyProviderOutcome({networkError:true}),error_summary:message.slice(0,1000),finished_at:new Date().toISOString()
   }).eq("id",executionId);
   await admin.from("activity_events").insert({
    organization_id,actor_id:user.id,event_type:"automation_action_unknown",
    entity_type:"automation_task",entity_id:task_id,
    summary:"Email delivery outcome could not be confirmed",
    metadata:{execution_id:executionId,action_type:"send_supplier_email"}
   });
   // Never reset the task to approved: Resend may have accepted the email
   // before the network connection failed. Manual reconciliation is required.
   return json({
    error:"No se pudo confirmar el resultado del proveedor. La acción queda bloqueada para evitar un envío duplicado.",
    execution_id:executionId,execution_status:"unknown"
   },502,headers);
  }

  const providerResult=await response.json().catch(()=>({}));
  if(!response.ok){
   const message=String(providerResult?.message||"Email provider rejected the message").slice(0,1000);
   await admin.from("automation_action_executions").update({
    status:classifyProviderOutcome({httpOk:false}),error_summary:message,finished_at:new Date().toISOString()
   }).eq("id",executionId);
   await admin.from("automation_tasks").update({status:"failed"}).eq("organization_id",organization_id).eq("id",task_id);
   await admin.from("activity_events").insert({
    organization_id,actor_id:user.id,event_type:"automation_action_failed",
    entity_type:"automation_task",entity_id:task_id,
    summary:"Approved supplier email was rejected by the provider",
    metadata:{execution_id:executionId,action_type:"send_supplier_email",error:message}
   });
   return json({error:message,execution_id:executionId,execution_status:"failed"},502,headers);
  }

  const providerReference=String(providerResult?.id||"");
  const finishedAt=new Date().toISOString();
  if(!providerReference){
   await admin.from("automation_action_executions").update({
    status:"unknown",error_summary:"Provider returned a success response without a message reference",finished_at:finishedAt
   }).eq("id",executionId);
   await admin.from("activity_events").insert({
    organization_id,actor_id:user.id,event_type:"automation_action_unknown",
    entity_type:"automation_task",entity_id:task_id,
    summary:"Provider accepted the request but returned no message reference",
    metadata:{execution_id:executionId,action_type:"send_supplier_email"}
   });
   return json({
    error:"El proveedor respondió correctamente, pero no devolvió una referencia verificable. La ejecución queda bloqueada para revisión manual.",
    execution_id:executionId,execution_status:"unknown"
   },502,headers);
  }
  const {error:executionUpdateError}=await admin.from("automation_action_executions").update({
   status:classifyProviderOutcome({httpOk:true}),provider_reference:providerReference||null,finished_at:finishedAt
  }).eq("id",executionId);
  if(executionUpdateError){
   // The provider accepted the email. The unique execution key still prevents
   // a retry; return an explicit reconciliation warning rather than resend.
   return json({
    error:"El proveedor aceptó el correo, pero no se pudo cerrar el registro de ejecución. No vuelvas a enviarlo.",
    execution_id:executionId,execution_status:"claimed",provider_reference:providerReference||null
   },500,headers);
  }

  const {error:taskUpdateError}=await admin.from("automation_tasks").update({
   status:"completed",completed_at:finishedAt
  }).eq("organization_id",organization_id).eq("id",task_id);
  await admin.from("activity_events").insert({
   organization_id,actor_id:user.id,event_type:"automation_action_succeeded",
   entity_type:"automation_task",entity_id:task_id,
   summary:"Approved supplier email sent to "+supplierName,
   metadata:{execution_id:executionId,action_type:"send_supplier_email",provider_reference:providerReference||null,recipient:supplierEmail}
  });
  if(taskUpdateError){
   return json({
    error:"El correo se envió y quedó auditado, pero no se pudo cerrar el estado de la tarea.",
    execution_id:executionId,execution_status:"succeeded",provider_reference:providerReference||null
   },500,headers);
  }
  return json({ok:true,id:providerReference,execution_id:executionId,execution_status:"succeeded"},200,headers);
 }catch(error){
  const message=error instanceof Error?error.message:"Unexpected error";
  return json({error:message},400,headers);
 }
});
