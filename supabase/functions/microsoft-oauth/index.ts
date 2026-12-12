import { createClient } from "npm:@supabase/supabase-js@2";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Access-Control-Allow-Origin": Deno.env.get("APP_BASE_URL") || "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" } });
const txt = (v: unknown) => String(v ?? "").trim();
const enc = new TextEncoder();
function b64url(bytes: Uint8Array) { let s=""; for(const b of bytes)s+=String.fromCharCode(b); return btoa(s).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_"); }
function decodeB64(v:string) { const s=atob(v); return Uint8Array.from(s,c=>c.charCodeAt(0)); }
function base64(v:Uint8Array) { let s=""; for(const b of v)s+=String.fromCharCode(b); return btoa(s); }
async function sha256(v:string) { const h=new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(v))); return [...h].map(x=>x.toString(16).padStart(2,"0")).join(""); }
async function encrypt(value:unknown) {
  const raw=Deno.env.get("INTEGRATION_ENCRYPTION_KEY")||"", keyBytes=decodeB64(raw);
  if(keyBytes.length!==32)throw new Error("INTEGRATION_ENCRYPTION_KEY must be configured as a base64-encoded 32-byte key.");
  const key=await crypto.subtle.importKey("raw",keyBytes,"AES-GCM",false,["encrypt"]),iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,enc.encode(JSON.stringify(value)));
  return "v1."+base64(iv)+"."+base64(new Uint8Array(cipher));
}
function appRedirect(status:string,message="") {
  const base=Deno.env.get("APP_BASE_URL");
  if(!base)throw new Error("APP_BASE_URL must be configured to finish Microsoft OAuth.");
  const target=new URL(base);target.searchParams.set("integration","microsoft_onedrive");target.searchParams.set("status",status);
  if(message)target.searchParams.set("message",message.slice(0,180));
  return Response.redirect(target.toString(),303);
}
function config() {
  const clientId=Deno.env.get("MICROSOFT_CLIENT_ID")||"",clientSecret=Deno.env.get("MICROSOFT_CLIENT_SECRET")||"";
  const tenant=Deno.env.get("MICROSOFT_TENANT_ID")||"common",supabaseUrl=Deno.env.get("SUPABASE_URL")||"";
  if(!clientId||!clientSecret||!supabaseUrl)throw new Error("Configure MICROSOFT_CLIENT_ID, MICROSOFT_CLIENT_SECRET and SUPABASE_URL in Supabase Function Secrets.");
  if(!/^[A-Za-z0-9.-]{1,120}$/.test(tenant))throw new Error("MICROSOFT_TENANT_ID is invalid.");
  const redirectUri=Deno.env.get("MICROSOFT_REDIRECT_URI")||supabaseUrl.replace(/\/$/,"")+"/functions/v1/microsoft-oauth";
  const redirect=new URL(redirectUri);
  if(redirect.protocol!=="https:")throw new Error("Microsoft OAuth redirect URI must use HTTPS.");
  return {clientId,clientSecret,tenant,redirectUri,authorize:"https://login.microsoftonline.com/"+tenant+"/oauth2/v2.0/authorize",token:"https://login.microsoftonline.com/"+tenant+"/oauth2/v2.0/token"};
}
function validDrivePath(raw:string) {
  const path=txt(raw).replace(/^\/+|\/+$/g,"");
  if(!path||path.split("/").some(part=>!part||part==="."||part===".."||/[?#%\\]/.test(part))||! /\.(xlsx|xlsm)$/i.test(path))
    throw new Error("Introduce la ruta de un libro .xlsx o .xlsm dentro del OneDrive del usuario conectado, por ejemplo STOCKPULSE/Inventario.xlsx.");
  return path;
}
function graphPath(path:string) { return path.split("/").map(encodeURIComponent).join("/"); }
async function graphJson(url:string,token:string) {
  const r=await fetch(url,{headers:{Authorization:"Bearer "+token,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(20000)});
  const body=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error("Microsoft Graph devolvió HTTP "+r.status+". Comprueba el acceso al libro y los permisos Files.Read.");
  return body;
}
async function upsertConnection(db:any,orgId:string,userId:string,tokenData:any,meta:any,item:any) {
  const keyRaw=Deno.env.get("INTEGRATION_ENCRYPTION_KEY")||"",keyBytes=decodeB64(keyRaw);
  if(keyBytes.length!==32)throw new Error("INTEGRATION_ENCRYPTION_KEY must be configured before connecting OneDrive.");
  const secret={provider:"microsoft_onedrive",access_token:tokenData.access_token,refresh_token:tokenData.refresh_token,expires_at:Date.now()+Number(tokenData.expires_in||3600)*1000,drive_item_id:item.id,drive_id:item.parentReference?.driveId||"",file_name:item.name,file_path:meta.file_path,worksheet_name:meta.worksheet_name,range:meta.range};
  const ciphertext=await encrypt(secret),displayName=txt(item.name)||"Excel Online";
  const {data:row,error}=await db.from("integration_connections").upsert({organization_id:orgId,provider:"microsoft_onedrive",display_name:displayName,status:"pending",granted_scopes:["offline_access","User.Read","Files.Read"],last_error:null,updated_at:new Date().toISOString()},{onConflict:"organization_id,provider,display_name"}).select("id,provider,display_name,status,last_synced_at,updated_at").single();
  if(error)throw error;
  const {error:secretError}=await db.from("integration_credentials").upsert({organization_id:orgId,connection_id:row.id,secret_ciphertext:ciphertext,key_version:1,updated_at:new Date().toISOString()},{onConflict:"organization_id,connection_id"});
  if(secretError){await db.from("integration_connections").update({status:"error",last_error:"No se pudieron guardar las credenciales cifradas."}).eq("organization_id",orgId).eq("id",row.id);throw secretError;}
  const {data:ready,error:readyError}=await db.from("integration_connections").update({status:"connected",secret_reference:"integration_credentials:"+row.id,last_error:null,updated_at:new Date().toISOString()}).eq("organization_id",orgId).eq("id",row.id).select("id,provider,display_name,status,last_synced_at,updated_at").single();
  if(readyError)throw readyError;
  await db.from("activity_events").insert({organization_id:orgId,actor_id:userId,event_type:"integration_connected",entity_type:"integration_connection",entity_id:row.id,summary:"Microsoft OneDrive conectado: "+displayName,metadata:{provider:"microsoft_onedrive",file_name:item.name}});
  return ready;
}
async function start(req:Request) {
  const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!anon||!service)throw new Error("Supabase server credentials are not configured.");
  const bearer=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");if(!bearer)throw new Error("Authentication required.");
  const auth=createClient(url,anon,{global:{headers:{Authorization:"Bearer "+bearer}}});
  const {data:{user},error:authError}=await auth.auth.getUser();if(authError||!user)throw new Error("Invalid session.");
  const body=await req.json(),orgId=txt(body.organization_id);
  if(!orgId)throw new Error("Organization is required.");
  const db=createClient(url,service);
  const {data:member,error}=await db.from("organization_members").select("role").eq("organization_id",orgId).eq("user_id",user.id).maybeSingle();
  if(error)throw error;if(!member||!["owner","admin"].includes(member.role))throw new Error("Only an owner or admin can connect Microsoft 365.");
  const filePath=validDrivePath(txt(body.file_path)),worksheet=txt(body.worksheet_name)||"",range=txt(body.range)||"A1:Z2001";
  if(!/^[A-Za-z0-9_ !:$.'-]{1,120}$/.test(range))throw new Error("Excel range contains unsupported characters.");
  const cfg=config(),state=b64url(crypto.getRandomValues(new Uint8Array(32))),stateHash=await sha256(state),codeVerifier=b64url(crypto.getRandomValues(new Uint8Array(48))),codeChallenge=b64url(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(codeVerifier))));
  const {error:stateError}=await db.from("integration_oauth_states").insert({state_hash:stateHash,organization_id:orgId,user_id:user.id,provider:"microsoft_onedrive",metadata:{file_path:filePath,worksheet_name:worksheet,range,code_verifier:codeVerifier},expires_at:new Date(Date.now()+10*60*1000).toISOString()});
  if(stateError)throw stateError;
  const authorize=new URL(cfg.authorize);
  authorize.search=new URLSearchParams({client_id:cfg.clientId,response_type:"code",response_mode:"query",redirect_uri:cfg.redirectUri,scope:"offline_access User.Read Files.Read",state,code_challenge:codeChallenge,code_challenge_method:"S256",prompt:"select_account"}).toString();
  return json({ok:true,authorization_url:authorize.toString()});
}
async function callback(req:Request) {
  const current=new URL(req.url),code=current.searchParams.get("code")||"",state=current.searchParams.get("state")||"",providerError=current.searchParams.get("error_description")||current.searchParams.get("error")||"";
  if(providerError)return appRedirect("error","Microsoft rechazó la autorización: "+providerError);
  if(!code||!state) return appRedirect("error","Falta el código o el estado de autorización.");
  const url=Deno.env.get("SUPABASE_URL")||"",service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
  if(!url||!service)return appRedirect("error","Supabase server credentials are not configured.");
  const db=createClient(url,service),stateHash=await sha256(state);
  const {data:stateRow,error:stateError}=await db.from("integration_oauth_states").update({consumed_at:new Date().toISOString()}).eq("state_hash",stateHash).eq("provider","microsoft_onedrive").is("consumed_at",null).gt("expires_at",new Date().toISOString()).select("organization_id,user_id,metadata").maybeSingle();
  if(stateError||!stateRow)return appRedirect("error","El estado OAuth ha caducado o ya se ha utilizado. Vuelve a conectar.");
  try {
    const {data:member,error:memberError}=await db.from("organization_members").select("role").eq("organization_id",stateRow.organization_id).eq("user_id",stateRow.user_id).maybeSingle();
    if(memberError||!member||!["owner","admin"].includes(member.role))throw new Error("El usuario ya no tiene permisos de administrador en esta organización.");
    const cfg=config(),tokenResponse=await fetch(cfg.token,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:cfg.clientId,client_secret:cfg.clientSecret,grant_type:"authorization_code",code,redirect_uri:cfg.redirectUri,scope:"offline_access User.Read Files.Read",code_verifier:String((stateRow.metadata||{}).code_verifier||"")}),redirect:"error",signal:AbortSignal.timeout(20000)});
    const tokenData=await tokenResponse.json();
    if(!tokenResponse.ok||!tokenData.access_token||!tokenData.refresh_token)throw new Error("Microsoft no devolvió los tokens necesarios. Comprueba los permisos offline_access y el registro de la aplicación.");
    const meta=stateRow.metadata||{},filePath=validDrivePath(String(meta.file_path||""));
    const item=await graphJson("https://graph.microsoft.com/v1.0/me/drive/root:/"+graphPath(filePath)+":?$select=id,name,parentReference,file,webUrl",tokenData.access_token);
    if(!item.id||!String(item.name||"").match(/\.(xlsx|xlsm)$/i))throw new Error("La ruta debe apuntar a un libro Excel .xlsx o .xlsm.");
    const connection=await upsertConnection(db,stateRow.organization_id,stateRow.user_id,tokenData,meta,item);
    return appRedirect("connected","OneDrive conectado: "+connection.display_name);
  } catch(error) {
    console.error("STOCKPULSE Microsoft OAuth:",error);
    return appRedirect("error",error instanceof Error?error.message:"No se pudo completar la conexión Microsoft.");
  }
}
Deno.serve(async (req:Request)=>{
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:{"Access-Control-Allow-Origin":Deno.env.get("APP_BASE_URL")||"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"}});
  try {
    if(req.method==="GET")return await callback(req);
    if(req.method==="POST")return await start(req);
    return json({error:"Method not allowed"},405);
  } catch(error) { const message=error instanceof Error?error.message:"Unexpected Microsoft OAuth error";console.error("STOCKPULSE Microsoft OAuth:",message);return json({error:message},400); }
});
