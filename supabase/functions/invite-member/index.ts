import { createClient } from "npm:@supabase/supabase-js@2";
import { evaluateAutomationOrigin } from "../_shared/automation-origin.mjs";

const corsHeaders=(origin:string|null):Record<string,string>=>({
 ...(origin?{"Access-Control-Allow-Origin":origin}:{}),
 "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type",
 "Access-Control-Allow-Methods":"POST, OPTIONS",
 "Vary":"Origin"
});
const json=(body:unknown,status:number,headers:Record<string,string>)=>Response.json(body,{status,headers});

Deno.serve(async req=>{
 const originPolicy=evaluateAutomationOrigin(req.headers.get("origin"),Deno.env.get("APP_BASE_URL"));
 const headers=corsHeaders(originPolicy.corsOrigin);
 if(req.method==="OPTIONS"){
  if(!originPolicy.allowed)return json({error:"Origin not allowed",details:originPolicy.reason},403,headers);
  return new Response("ok",{headers});
 }
 if(!originPolicy.allowed)return json({error:"Origin not allowed",details:originPolicy.reason},403,headers);
 if(req.method!=="POST")return json({error:"Method not allowed"},405,headers);

 let admin:any=null;
 let reservationId:string|null=null;
 let organizationId:string|null=null;
 try{
  const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const token=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
  if(!token)throw new Error("Authentication required");
  const auth=createClient(url,anon,{global:{headers:{Authorization:"Bearer "+token}}});
  const {data:{user},error:authError}=await auth.auth.getUser();
  if(authError||!user)throw new Error("Invalid session");

  admin=createClient(url,service);
  const body=await req.json();
  organizationId=String(body.organization_id||"");
  const email=String(body.email||"").trim().toLowerCase();
  const role=String(body.role||"viewer");
  if(!organizationId||!/^\S+@\S+\.\S+$/.test(email))throw new Error("Organization and valid email are required");
  if(!["viewer","operator","manager","admin"].includes(role))throw new Error("Invalid role");

  const {data:membership,error:memberError}=await admin.from("organization_members")
   .select("role").eq("organization_id",organizationId).eq("user_id",user.id).maybeSingle();
  if(memberError)throw memberError;
  if(!membership||!["owner","admin"].includes(membership.role))throw new Error("Admin permission required");
  if(membership.role==="admin"&&role==="admin")throw new Error("Only an owner can invite another admin");

  // Reserve a seat under an organization row lock before creating an Auth invite.
  // This prevents concurrent administrators from exceeding the plan's seat cap.
  const {data:seat,error:seatError}=await admin.rpc("reserve_organization_member_seat",{
   _organization_id:organizationId,_email:email
  });
  if(seatError)throw seatError;
  if(seat?.already_member)throw new Error("This email is already a member of the organization");
  reservationId=String(seat?.reservation_id||"");
  if(!reservationId)throw new Error("The database did not reserve an organization seat");

  let invited:any=null;
  const {data:inviteData,error:inviteError}=await admin.auth.admin.inviteUserByEmail(email,{data:{organization_id:organizationId,invited_role:role}});
  if(inviteError){
   if(!/already|registered|exists/i.test(inviteError.message))throw inviteError;
   for(let page=1;page<=10&&!invited;page++){
    const {data,error}=await admin.auth.admin.listUsers({page,perPage:200});
    if(error)throw error;
    invited=data.users.find((u:any)=>u.email?.toLowerCase()===email)||null;
    if(data.users.length<200)break;
   }
   if(!invited)throw new Error("Existing account found but could not be resolved. Ask the user to contact the organization owner.");
  }else invited=inviteData.user;
  if(!invited?.id)throw new Error("Invitation did not return a user ID");

  const {error:insertError}=await admin.from("organization_members").insert({
   organization_id:organizationId,user_id:invited.id,role
  });
  if(insertError)throw insertError;

  const {error:releaseError}=await admin.rpc("release_organization_member_seat",{
   _organization_id:organizationId,_reservation_id:reservationId
  });
  if(releaseError){
   // A cleanup failure must not turn a successfully-created membership into a
   // reported invitation failure; the reservation expires after 30 minutes.
   console.error("Could not release invitation seat reservation",releaseError);
  }else reservationId=null;

  await admin.from("activity_events").insert({
   organization_id:organizationId,actor_id:user.id,event_type:"member_invited",
   entity_type:"user",summary:"Invitation sent to "+email,metadata:{role}
  });
  return json({ok:true,email,role,plan_key:seat.plan_key||null,members_limit:seat.members_limit||null},200,headers);
 }catch(e){
  if(admin&&organizationId&&reservationId){
   try{
    const cleanup=await admin.rpc("release_organization_member_seat",{
     _organization_id:organizationId,_reservation_id:reservationId
    });
    if(cleanup.error)console.error("Could not release failed invitation seat reservation",cleanup.error);
   }catch(cleanupError){
    console.error("Could not release failed invitation seat reservation",cleanupError);
   }
  }
  const message=e instanceof Error?e.message:"Unexpected error";
  const status=/member limit reached|already a member|invitation for this email is already in progress/i.test(message)?409:400;
  return json({error:message},status,headers);
 }
});
