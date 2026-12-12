import { createClient } from "npm:@supabase/supabase-js@2";
import Stripe from "npm:stripe@17.7.0";
import { evaluateAutomationOrigin } from "../_shared/automation-origin.mjs";
const cors=(origin:string|null):Record<string,string>=>({... (origin?{"Access-Control-Allow-Origin":origin}:{}),"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"});
const json=(body:unknown,status:number,headers:Record<string,string>)=>Response.json(body,{status,headers});
Deno.serve(async req=>{
 const appUrl=Deno.env.get("APP_BASE_URL")||"";
 const originPolicy=evaluateAutomationOrigin(req.headers.get("origin"),appUrl);
 const headers=cors(originPolicy.corsOrigin);
 if(req.method==="OPTIONS"){
  if(!originPolicy.allowed)return json({error:"Origin not allowed",details:originPolicy.reason},403,headers);
  return new Response("ok",{headers});
 }
 if(!originPolicy.allowed)return json({error:"Origin not allowed",details:originPolicy.reason},403,headers);
 if(req.method!=="POST")return json({error:"Method not allowed"},405,headers);
 if(!appUrl) return json({error:"APP_BASE_URL is not configured"},503,headers);
 try{
  const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,secret=Deno.env.get("STRIPE_SECRET_KEY")!;
  const token=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");if(!token)throw new Error("Authentication required");
  const auth=createClient(url,anon,{global:{headers:{Authorization:"Bearer "+token}}});const {data:{user},error:ae}=await auth.auth.getUser();if(ae||!user)throw new Error("Invalid session");
  const admin=createClient(url,service);const {organization_id,plan}=await req.json();
  const prices:Record<string,string|undefined>={starter:Deno.env.get("STRIPE_PRICE_STARTER"),growth:Deno.env.get("STRIPE_PRICE_GROWTH"),scale:Deno.env.get("STRIPE_PRICE_SCALE")};
  if(!prices[plan])throw new Error("Plan is not configured in Stripe");
  const {data:m,error:me}=await admin.from("organization_members").select("role").eq("organization_id",organization_id).eq("user_id",user.id).maybeSingle();
  if(me)throw me;if(!m||!["owner","admin"].includes(m.role))throw new Error("Only an organization owner or admin can manage billing");
  const {data:org,error:oe}=await admin.from("organizations").select("name").eq("id",organization_id).single();if(oe)throw oe;
  const {data:sub}=await admin.from("organization_subscriptions").select("provider_customer_id").eq("organization_id",organization_id).maybeSingle();
  const stripe=new Stripe(secret,{apiVersion:"2025-02-24.acacia"});
  const session=await stripe.checkout.sessions.create({mode:"subscription",line_items:[{price:prices[plan]!,quantity:1}],customer:sub?.provider_customer_id||undefined,customer_email:sub?.provider_customer_id?undefined:user.email||undefined,client_reference_id:organization_id,metadata:{organization_id,plan_key:plan},subscription_data:{metadata:{organization_id,plan_key:plan}},success_url:appUrl+"?billing=success",cancel_url:appUrl+"?billing=cancelled"});
  return json({url:session.url},200,headers);
 }catch(e){return json({error:e instanceof Error?e.message:"Unexpected error"},400,headers)}
});
