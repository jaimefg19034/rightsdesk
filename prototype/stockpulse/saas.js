/* STOCKPULSE SaaS control plane — browser-safe Supabase client.
 * Only the Supabase publishable/anon key belongs in this browser module. Server secrets stay in Edge Functions.
 */
(()=>{"use strict";
const $=id=>document.getElementById(id);
const CONFIG_KEY="stockpulse_supabase_config_v1",ORG_KEY="stockpulse_active_org_v1";
let client=null,user=null,orgs=[],activeOrg=null,role=null,cloudSnapshot=null,authBusy=false,billingReady=false,creatingMetadataOrg=false,seatCapacityAvailable=false;
const safe=(v)=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function note(id,msg){const el=$(id);if(el)el.textContent=msg}
function status(text,tone=""){const el=$("saasGlobalStatus");if(el){el.textContent=text;el.className="saas-status "+tone}}
function config(){try{return JSON.parse(localStorage.getItem(CONFIG_KEY)||"null")}catch{return null}}
function active(){return !!client&&!!user&&!!activeOrg}
function setButtons(){const ready=!!client&&!!user;["saasReloadOrgs","saasCreateOrg","saasRefreshTasks"].forEach(id=>{if($(id))$(id).disabled=!ready});if($("saasSaveOrgProfile"))$("saasSaveOrgProfile").disabled=!active()||!["owner","admin"].includes(role);if($("saasOrgProfileType"))$("saasOrgProfileType").disabled=!active()||!["owner","admin"].includes(role);if($("saasRunCloudAutomations"))$("saasRunCloudAutomations").disabled=!active()||!["owner","admin","manager","operator"].includes(role);$("saasLogout").disabled=!user;$("saasOrgSelect").disabled=!user;$("saasPush").disabled=!active()||!["owner","admin","manager","operator"].includes(role);$("saasPull").disabled=!active();$("saasInviteButton").disabled=!active()||!["owner","admin"].includes(role)||!seatCapacityAvailable;document.querySelectorAll("[data-saas-plan]").forEach(b=>b.disabled=!active()||!["owner","admin"].includes(role));if($("saasBillingPortal"))$("saasBillingPortal").disabled=!active()||!["owner","admin"].includes(role)||!billingReady}
function setAuthUi(){note("saasAuthSummary",user?("Sesión activa · "+user.email):"Inicia sesión o crea la cuenta del administrador.");note("saasAuthNote",user?"Autenticación gestionada por Supabase Auth.":"Configura Supabase y accede con tu correo.");$("saasLogin").disabled=!!user;$("saasSignup").disabled=!!user;setButtons();if(user)status("USUARIO AUTENTICADO","good");else if(client)status("CLOUD CONECTADO · SIN SESIÓN","warn");else status("CLOUD SIN CONFIGURAR","warn")}
function makeClient(c){if(!window.supabase?.createClient)throw Error("No se ha podido cargar el SDK de Supabase. Comprueba la conexión.");return window.supabase.createClient(c.url,c.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}})}
async function connect(c,saveConfig=true){if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(c.url))throw Error("Introduce una Project URL válida de Supabase.");if(!c.key||c.key.length<20)throw Error("La clave pública parece incompleta.");client=makeClient(c);if(saveConfig)localStorage.setItem(CONFIG_KEY,JSON.stringify(c));const {data,error}=await client.auth.getSession();if(error)throw error;user=data.session?.user||null;client.auth.onAuthStateChange((_event,session)=>{user=session?.user||null;setAuthUi();if(user)refreshOrgs().then(ensureOrganizationFromMetadata).catch(e=>note("saasAuthNote",e.message));else{orgs=[];activeOrg=null;role=null;renderOrgSelect();applyOrganizationProfile();setButtons()}});setAuthUi();if(user){await refreshOrgs();await ensureOrganizationFromMetadata()}note("saasConnectionNote","Conexión establecida. Sesión persistente activada; el acceso a datos se controla con RLS.");return true}
function renderOrgSelect(){const el=$("saasOrgSelect");if(!el)return;el.innerHTML=orgs.length?orgs.map(o=>'<option value="'+safe(o.id)+'">'+safe(o.name)+'</option>').join(""):'<option value="">'+(user?"Crea o solicita acceso a una organización":"Inicia sesión")+"</option>";if(activeOrg&&orgs.some(o=>o.id===activeOrg.id))el.value=activeOrg.id;note("saasRoleBadge",role?role.toUpperCase():"SIN ORGANIZACIÓN");setButtons()}
async function refreshCommandCenter(){
 const metrics=$("saasCommandMetrics"),activity=$("saasCommandActivity"),updated=$("saasCommandUpdated"),health=$("saasCommandHealth");
 if(!metrics||!activity)return;
 if(!active()){metrics.innerHTML='<div class="saas-empty">Inicia sesión y selecciona una organización.</div>';activity.innerHTML='<div class="saas-empty">Sin organización seleccionada.</div>';if(updated)updated.textContent="SIN ORGANIZACIÓN";return}
 const {data,error}=await client.rpc("get_organization_command_center",{_organization_id:activeOrg.id});
 if(error){metrics.innerHTML='<div class="saas-empty">Centro de mando no disponible. Comprueba que la migración 202612080009 esté aplicada. '+safe(error.message)+'</div>';activity.innerHTML='<div class="saas-empty">No se pudo consultar la actividad.</div>';if(updated)updated.textContent="NO DISPONIBLE";return}
 const inv=data.inventory||{},buy=data.purchasing||{},auto=data.automation||{};
 const cards=[["Productos activos",inv.active_products||0,"Inventario"],["Sin existencias",inv.stockout_products||0,"Inventario"],["Stock bajo",inv.low_stock_products||0,"Inventario"],["Pedidos abiertos",buy.open_orders||0,(buy.overdue_orders||0)+" vencidos"],["Tareas abiertas",auto.open_tasks||0,(auto.high_priority_tasks||0)+" prioridad alta/crítica"],["Ejecuciones ambiguas",auto.ambiguous_executions||0,"Revisión humana requerida"],["Éxito automatizaciones",Number(auto.success_rate_30d||0).toLocaleString("es-ES")+"%","Últimos 30 días"],["Ejecuciones fallidas",auto.failed_runs_30d||0,"Últimos 30 días"]];
 metrics.innerHTML=cards.map(([label,value,detail])=>'<div class="metric"><span>'+safe(label)+'</span><b>'+safe(value)+'</b><small>'+safe(detail)+'</small></div>').join("");
 if(health)health.textContent="Ejecuciones: "+(auto.runs_30d||0)+" en 30 días · "+(auto.finished_runs_30d||0)+" finalizadas. Tasa de éxito = succeeded / (succeeded + partial + failed); no incluye queued ni running.";
 const labels={automation_task_approved:"Tarea aprobada",automation_task_dismissed:"Tarea descartada",automation_action_succeeded:"Acción completada",automation_action_failed:"Acción fallida",automation_action_unknown:"Resultado ambiguo",automation_execution_reconciled_sent:"Envío reconciliado",automation_execution_reconciled_not_sent:"No envío reconciliado",stock_movement_applied:"Movimiento de inventario",purchase_order_created:"Pedido creado",purchase_order_approved:"Pedido aprobado"};
 const events=Array.isArray(data.recent_activity)?data.recent_activity:[];
 activity.innerHTML=events.map(e=>'<div class="saas-list-item"><div style="min-width:0;flex:1"><b>'+safe(labels[e.event_type]||e.event_type||"Actividad")+'</b><small>'+safe(e.summary||"Evento registrado")+'</small></div><small>'+(e.created_at?new Date(e.created_at).toLocaleString("es-ES"):"")+'</small></div>').join("")||'<div class="saas-empty">Todavía no hay actividad registrada.</div>';
 if(updated)updated.textContent="ACTUALIZADO "+new Date(data.generated_at||Date.now()).toLocaleTimeString("es-ES");
}
async function refreshOrgs(){if(!client||!user)return;const {data:members,error}=await client.from("organization_members").select("organization_id,role,created_at").eq("user_id",user.id);if(error)throw error;const list=[];for(const m of members||[]){const {data:o,error:oe}=await client.from("organizations").select("id,name,slug,business_type").eq("id",m.organization_id).maybeSingle();if(oe)throw oe;if(o)list.push({...o,role:m.role,memberSince:m.created_at})}orgs=list;const saved=localStorage.getItem(ORG_KEY);activeOrg=list.find(o=>o.id===saved)||list[0]||null;role=activeOrg?.role||null;if(activeOrg)localStorage.setItem(ORG_KEY,activeOrg.id);renderOrgSelect();applyOrganizationProfile();await refreshMembers();await refreshSnapshotMeta();await refreshCommandCenter();await refreshCloudTasks();await refreshBilling();setButtons()}
function applyOrganizationProfile(){
 const type=activeOrg?.business_type||"other",select=$("saasOrgProfileType");
 if(select)select.value=type;
 const app=window.STOCKPULSE_APP;
 if(activeOrg&&app?.configureBusinessProfile){
  try{app.configureBusinessProfile(type)}catch(e){note("saasSyncNote","No se pudo aplicar el perfil de empresa: "+e.message)}
 }
}
async function ensureOrganizationFromMetadata(){
 if(!user||orgs.length||creatingMetadataOrg)return;
 const meta=user.user_metadata||{},name=String(meta.stockpulse_company_name||"").trim(),type=String(meta.stockpulse_business_type||"");
 if(name.length>=2&&["services","professional_services","technology_software","retail","ecommerce","wholesale_distribution","manufacturing","hospitality","construction","healthcare_wellness","other"].includes(type)){
  creatingMetadataOrg=true;
  try{await createOrg(name,type);note("saasAuthNote","Cuenta confirmada y espacio de empresa creado. Ya puedes empezar a configurar tu operación.")}
  finally{creatingMetadataOrg=false}
 }
}
let orgMembersCache=[];
async function refreshMembers(){
 const box=$("saasMembers");if(!box)return;
 const inviteButton=$("saasInviteButton");
 seatCapacityAvailable=false;
 if(!activeOrg){
  const permissionPanel=$("saasPermissionPanel");if(permissionPanel)permissionPanel.hidden=true;orgMembersCache=[];
  box.innerHTML='<div class="saas-empty">Crea o selecciona una organización.</div>';
  $("saasMemberCount").textContent="0 MIEMBROS";
  if(inviteButton)inviteButton.disabled=true;
  return;
 }
 const {data,error}=await client.from("organization_members").select("user_id,role,created_at").eq("organization_id",activeOrg.id).order("created_at");
 if(error){
  const permissionPanel=$("saasPermissionPanel");if(permissionPanel)permissionPanel.hidden=true;orgMembersCache=[];
  box.innerHTML='<div class="saas-empty">'+safe(error.message)+"</div>";
  if(inviteButton)inviteButton.disabled=true;
  await refreshAutomationAudit();return;
 }
 const {data:seat,error:seatError}=await client.rpc("get_organization_seat_usage",{_organization_id:activeOrg.id});
 const members=data||[];orgMembersCache=members;
 if(seatError){
  $("saasMemberCount").textContent=members.length+" MIEMBROS · LÍMITES SIN CONFIGURAR";
  if(inviteButton)inviteButton.disabled=true;
 }else{
  const used=Number(seat?.members_used??members.length);
  const limit=Number(seat?.members_limit??0);
  const pending=Number(seat?.pending_invitations??0);
  const available=Number(seat?.available_seats??0);
  seatCapacityAvailable=available>0;
  $("saasMemberCount").textContent=used+" / "+limit+" MIEMBROS"+(pending?" · "+pending+" INVITACIONES PENDIENTES":"");
  if(inviteButton)inviteButton.disabled=!active()||!["owner","admin"].includes(role)||!seatCapacityAvailable;
 }
 box.innerHTML=members.map(m=>{
  const canEdit=["owner","admin"].includes(role)&&m.user_id!==user.id&&m.role!=="owner";
  return '<div class="saas-list-item"><div><b>'+safe(m.user_id===user.id?(user.email||"Tu usuario"):"Usuario "+m.user_id.slice(0,8))+'</b><small>Desde '+new Date(m.created_at).toLocaleDateString("es-ES")+'</small></div><div class="saas-row" style="flex:0 0 auto"><span class="saas-status '+(m.role==="owner"?"good":"")+'">'+safe(m.role.toUpperCase())+"</span>"+(canEdit?'<select data-member-role="'+safe(m.user_id)+'"><option value="viewer" '+(m.role==="viewer"?"selected":"")+'>Viewer</option><option value="operator" '+(m.role==="operator"?"selected":"")+'>Operator</option><option value="manager" '+(m.role==="manager"?"selected":"")+'>Manager</option><option value="admin" '+(m.role==="admin"?"selected":"")+'>Admin</option></select>':"")+"</div></div>";
 }).join("")||'<div class="saas-empty">Todavía no hay miembros.</div>';
 await refreshMemberPermissionEditor(members);
}
async function refreshSnapshotMeta(){cloudSnapshot=null;$("saasLastSync").textContent="—";$("saasCloudVersion").textContent="—";if(!active())return;const {data,error}=await client.from("workspace_snapshots").select("version,updated_at,updated_by").eq("organization_id",activeOrg.id).maybeSingle();if(error){note("saasSyncNote","No se pudo consultar la copia cloud: "+error.message);return}cloudSnapshot=data;if(data){$("saasLastSync").textContent=new Date(data.updated_at).toLocaleString("es-ES");$("saasCloudVersion").textContent="v"+data.version}else{$("saasLastSync").textContent="Sin copia";$("saasCloudVersion").textContent="—"}}
async function login(email,password){const {data,error}=await client.auth.signInWithPassword({email,password});if(error)throw error;user=data.user;await refreshOrgs();await ensureOrganizationFromMetadata();setAuthUi()}
async function signup(email,password,companyName,businessType){if(String(companyName||"").trim().length<2)throw Error("Escribe el nombre de tu empresa.");if(!["services","professional_services","technology_software","retail","ecommerce","wholesale_distribution","manufacturing","hospitality","construction","healthcare_wellness","other"].includes(businessType))throw Error("Selecciona el tipo de empresa.");const {data,error}=await client.auth.signUp({email,password,options:{data:{stockpulse_company_name:String(companyName).trim(),stockpulse_business_type:businessType}}});if(error)throw error;if(data.session){user=data.user;await refreshOrgs();await ensureOrganizationFromMetadata();setAuthUi();note("saasAuthNote","Cuenta y espacio empresarial creados correctamente.")}else note("saasAuthNote","Cuenta creada. Confirma tu correo y después inicia sesión: StockPulse recuperará los datos de empresa y terminará de crear tu espacio.")}
async function createOrg(name,businessType){const slug=(name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40)+"-"+Math.random().toString(36).slice(2,7)).slice(0,50);const {data,error}=await client.rpc("create_organization",{_name:name,_slug:slug,_business_type:businessType});if(error)throw error;localStorage.setItem(ORG_KEY,data);await refreshOrgs();note("saasSyncNote","Organización creada con su perfil de empresa. Ya puedes configurar los módulos y cargar tus datos.")}
async function updateOrganizationProfile(businessType){if(!active())throw Error("Selecciona una organización.");if(!["owner","admin"].includes(role))throw Error("Solo el propietario o un administrador puede cambiar el perfil.");const {error}=await client.rpc("update_organization_profile",{_organization_id:activeOrg.id,_business_type:businessType});if(error)throw error;activeOrg.business_type=businessType;const current=orgs.find(o=>o.id===activeOrg.id);if(current)current.business_type=businessType;applyOrganizationProfile();note("saasSyncNote","Tipo de empresa actualizado. Los módulos del espacio de trabajo se han adaptado al nuevo perfil.")}
async function pushSnapshot(){if(!active())throw Error("Inicia sesión y selecciona una organización.");if(!["owner","admin","manager","operator"].includes(role))throw Error("Tu rol no permite modificar los datos cloud.");const app=window.STOCKPULSE_APP;if(!app)throw Error("No se ha podido leer el espacio de trabajo.");const payload=JSON.parse(JSON.stringify(app.getState()));payload.businessProfile=activeOrg.business_type||payload.businessProfile||"other";const expectedVersion=cloudSnapshot?.version||0;const {data,error}=await client.rpc("save_workspace_snapshot",{_organization_id:activeOrg.id,_payload:payload,_expected_version:expectedVersion});if(error)throw error;await refreshSnapshotMeta();note("saasSyncNote","Copia subida correctamente · v"+(data?.[0]?.version||cloudSnapshot?.version||"1")+". Si otra persona ha subido cambios, actualiza la copia cloud antes de volver a intentarlo.")}
async function pullSnapshot(){if(!active())throw Error("Inicia sesión y selecciona una organización.");const {data,error}=await client.from("workspace_snapshots").select("payload,version,updated_at").eq("organization_id",activeOrg.id).maybeSingle();if(error)throw error;if(!data)throw Error("Esta organización todavía no tiene una copia cloud.");if(!confirm("Vas a sustituir los datos locales de este navegador por la copia cloud v"+data.version+". Exporta antes una copia desde Data desk si tienes cambios importantes. ¿Continuar?"))return;const p=data.payload;if(!p||!Array.isArray(p.products)||!Array.isArray(p.suppliers))throw Error("La copia cloud no tiene un formato STOCKPULSE válido.");p.businessProfile=activeOrg.business_type||p.businessProfile||"other";window.STOCKPULSE_APP.replaceState(p);await refreshSnapshotMeta();note("saasSyncNote","Datos cloud descargados · versión "+data.version+". El espacio local se ha actualizado.")}
async function invite(email,inviteRole){if(!active())throw Error("Selecciona una organización.");const {data,error}=await client.functions.invoke("invite-member",{body:{organization_id:activeOrg.id,email,role:inviteRole}});if(error)throw error;if(data?.error)throw Error(data.error);await refreshMembers();return data}
async function checkout(plan){if(!active())throw Error("Selecciona una organización.");const {data,error}=await client.functions.invoke("create-checkout-session",{body:{organization_id:activeOrg.id,plan}});if(error)throw error;if(data?.url)location.assign(data.url);else throw Error(data?.error||"Stripe no devolvió una URL de pago.")}
async function refreshAutomationUsage(){
 const el=$("saasAutomationUsage");if(!el)return;
 if(!active()){el.textContent="Consumo de automatizaciones: selecciona una organización y conecta tu cuenta.";return}
 const {data,error}=await client.rpc("get_automation_usage_summary",{_organization_id:activeOrg.id});
 if(error){el.textContent="Consumo de automatizaciones no disponible. Aplica la migración 202612080005 y vuelve a sincronizar.";return}
 const limits=data?.limits||{},usage=data?.usage||{};
 const fmt=value=>Number(value||0).toLocaleString("es-ES");
 const enabled=data?.automation_enabled===true;
 const period=data?.period_start&&data?.period_end?(" · Periodo "+data.period_start+" – "+data.period_end):"";
 el.textContent=(enabled?"Consumo del plan "+String(data.plan_key||"trial").toUpperCase():"Automatizaciones bloqueadas · suscripción "+String(data.subscription_status||"inactiva"))+
 " · Ejecuciones "+fmt(usage.automation_runs_reserved)+" / "+fmt(limits.monthly_automation_runs)+
 " · Recomendaciones "+fmt(usage.generated_tasks_reserved)+" / "+fmt(limits.monthly_generated_tasks)+
 " · Acciones externas "+fmt(usage.external_actions_reserved)+" / "+fmt(limits.monthly_external_actions)+
 " · Máx. "+fmt(limits.max_tasks_per_run)+" tareas por ejecución"+period;
}
async function refreshPlanEntitlements(){
 const el=$("saasFeatureEntitlements");if(!el)return;
 if(!active()){el.textContent="Capacidades del plan: selecciona una organización.";return}
 const {data,error}=await client.rpc("get_organization_entitlements",{_organization_id:activeOrg.id});
 if(error){el.textContent="Capacidades del plan no disponibles. Aplica la migración 202612080008 y vuelve a sincronizar.";return}
 const features=data?.features||{},limits=data?.limits||{},usage=data?.usage||{};
 const items=[
  ["Automatizaciones básicas",features.basic_automations],
  ["Inteligencia de demanda",features.demand_intelligence],
  ["Multi-almacén",features.multi_warehouse],
  ["Permiso para conexiones avanzadas",features.advanced_integrations],
  ["Multiempresa",features.multi_company]
 ];
 const list=items.map(([label,enabled])=>'<span class="saas-status '+(enabled?"good":"warn")+'">'+safe(label)+": "+(enabled?"Incluido":"No incluido")+"</span>").join(" · ");
 const warehouseLimit=Number(limits.max_warehouses||0),warehouseUsage=Number(usage.warehouses||0);
 el.innerHTML="<b>Capacidades reales · "+safe(String(data.plan_key||"trial").toUpperCase())+"</b><div style='margin-top:8px;line-height:2'>"+list+"</div><small>Almacenes: "+warehouseUsage+" / "+warehouseLimit+". Los límites se validan en el servidor. El permiso no significa que un conector externo ya esté desplegado; multiempresa permanece desactivado.</small>";
}
async function refreshBilling(){await refreshAutomationUsage();await refreshPlanEntitlements();const el=$("saasBillingStatus");if(!el)return;if(!active()||!["owner","admin"].includes(role)){billingReady=false;el.textContent="SOLO OWNER / ADMIN";el.className="saas-status";$("saasBillingPortal").disabled=true;return}const {data,error}=await client.from("organization_subscriptions").select("plan_key,status,provider_customer_id").eq("organization_id",activeOrg.id).maybeSingle();if(error){billingReady=false;el.textContent="BILLING SIN CONFIGURAR";el.className="saas-status warn";return}if(!data){billingReady=false;el.textContent="SIN SUSCRIPCIÓN";el.className="saas-status warn";$("saasBillingPortal").disabled=true;return}el.textContent=(data.plan_key||"trial").toUpperCase()+" · "+(data.status||"unknown").toUpperCase();el.className="saas-status "+(["active","trialing"].includes(data.status)?"good":"warn");billingReady=!!data.provider_customer_id;$("saasBillingPortal").disabled=!billingReady}

const MEMBER_PERMISSION_ITEMS=[
 ["Inventario","inventory.read","Consultar inventario"],
 ["Inventario","inventory.manage","Editar productos y movimientos"],
 ["Compras","purchasing.read","Consultar compras y proveedores"],
 ["Compras","purchasing.create","Crear pedidos"],
 ["Compras","purchasing.manage","Editar pedidos y proveedores"],
 ["Compras","purchasing.receive","Registrar recepciones"],
 ["Compras","purchasing.approve","Aprobar pedidos"],
 ["Automatizaciones","automation.read","Consultar tareas y recomendaciones"],
 ["Automatizaciones","automation.run","Ejecutar análisis autorizados"],
 ["Automatizaciones","automation.approve","Aprobar recomendaciones"],
 ["Automatizaciones","automation.manage","Configurar reglas"],
 ["Analítica","analytics.read","Consultar analítica"],
 ["Analítica","analytics.manage","Importar y gestionar datos analíticos"],
 ["Espacio de trabajo","workspace.read","Consultar la copia cloud"],
 ["Espacio de trabajo","workspace.write","Sincronizar cambios"]
];
const MEMBER_PERMISSION_CEILINGS={
 viewer:["inventory.read","purchasing.read","automation.read","analytics.read","workspace.read"],
 operator:["inventory.read","inventory.manage","purchasing.read","purchasing.create","purchasing.receive","automation.read","automation.run","analytics.read","analytics.manage","workspace.read","workspace.write"],
 manager:["inventory.read","inventory.manage","purchasing.read","purchasing.create","purchasing.manage","purchasing.receive","purchasing.approve","automation.read","automation.run","automation.approve","automation.manage","analytics.read","analytics.manage","workspace.read","workspace.write"]
};
async function refreshMemberPermissionEditor(members){
 const panel=$("saasPermissionPanel"),select=$("saasPermissionMember"),editor=$("saasPermissionEditor");
 if(!panel||!select||!editor)return;
 if(!active()||!["owner","admin"].includes(role)){panel.hidden=true;return}
 panel.hidden=false;
 const editable=(members||[]).filter(m=>!["owner","admin"].includes(m.role));
 if(!editable.length){select.innerHTML="";editor.innerHTML='<div class="saas-empty">No hay miembros con permisos delegables. Los accesos de owner y admin están protegidos.</div>';await refreshMemberPermissionAudit();return}
 const prior=select.value;
 select.innerHTML=editable.map(m=>'<option value="'+safe(m.user_id)+'">'+safe(m.user_id===user.id?(user.email||"Tu usuario"):"Usuario "+m.user_id.slice(0,8))+" · "+safe(m.role)+'</option>').join("");
 if(editable.some(m=>m.user_id===prior))select.value=prior;
 await loadMemberPermissionEditor();
 await refreshMemberPermissionAudit();
}
async function loadMemberPermissionEditor(){
 const select=$("saasPermissionMember"),editor=$("saasPermissionEditor"),noteEl=$("saasPermissionNote");
 if(!active()||!["owner","admin"].includes(role)||!select?.value)return;
 const memberId=select.value,member=orgMembersCache.find(m=>m.user_id===memberId);
 if(!member){editor.innerHTML='<div class="saas-empty">No se encuentra el miembro seleccionado.</div>';return}
 editor.innerHTML='<div class="saas-empty">Cargando permisos efectivos…</div>';
 const {data,error}=await client.rpc("get_organization_member_permissions",{_organization_id:activeOrg.id,_member_user_id:memberId});
 if(error){editor.innerHTML='<div class="saas-empty">'+safe(error.message)+'</div>';return}
 const ceiling=MEMBER_PERMISSION_CEILINGS[member.role]||[];
 const groups={};
 MEMBER_PERMISSION_ITEMS.forEach(([group,key,label])=>(groups[group]??=[]).push({key,label}));
 editor.innerHTML=Object.entries(groups).map(([group,items])=>'<div class="saas-permission-group"><b>'+safe(group)+'</b>'+items.map(item=>{
  const enabled=!!data?.[item.key],canAssign=ceiling.includes(item.key);
  return '<label class="saas-permission-item"><span><strong>'+safe(item.label)+'</strong><small>'+safe(item.key)+(canAssign?"":" · Fuera del límite del rol")+'</small></span><input type="checkbox" data-member-permission="'+safe(item.key)+'" '+(enabled?"checked ":"")+(canAssign?"":"disabled")+'></label>';
 }).join("")+'</div>').join("");
 if(noteEl)noteEl.textContent="Permisos efectivos de "+(member.user_id===user.id?(user.email||"tu usuario"):"usuario "+member.user_id.slice(0,8))+". Los cambios se guardan en servidor y quedan auditados.";
}
async function refreshMemberPermissionAudit(){
 const box=$("saasPermissionAudit");if(!box)return;
 if(!active()||!["owner","admin"].includes(role)){box.innerHTML='<div class="saas-empty">Historial reservado a owner y admin.</div>';return}
 const {data,error}=await client.rpc("get_organization_permission_events",{_organization_id:activeOrg.id,_limit:30});
 if(error){box.innerHTML='<div class="saas-empty">'+safe(error.message)+'</div>';return}
 const rows=Array.isArray(data)?data:[];
 box.innerHTML=rows.map(e=>{
  const label=e.event_type==="permission_reset"?"Restablecido al valor del rol":"Permiso personalizado";
  const before=e.prior_allowed===null?"—":(e.prior_allowed?"Permitido":"Denegado");
  const after=e.next_allowed===null?"—":(e.next_allowed?"Permitido":"Denegado");
  return '<div class="saas-list-item"><div style="min-width:0;flex:1"><b>'+safe(e.permission_key)+'</b><small>'+safe(label)+' · '+safe(e.target_email||"Miembro")+'</small><small>'+safe(before)+' → '+safe(after)+' · Por '+safe(e.actor_email||"Administrador")+'</small></div><small>'+new Date(e.created_at).toLocaleString("es-ES")+'</small></div>';
 }).join("")||'<div class="saas-empty">Todavía no hay cambios de permisos.</div>';
}
async function setMemberPermission(permissionKey,allowed){
 const memberId=$("saasPermissionMember")?.value;
 if(!active()||!memberId)throw Error("Selecciona un miembro.");
 const {data,error}=await client.rpc("set_organization_member_permission",{_organization_id:activeOrg.id,_member_user_id:memberId,_permission_key:permissionKey,_allowed:allowed});
 // Always re-read the server's effective value. If the RPC is rejected (for
 // example, a role ceiling changed concurrently), never leave a false toggle
 // visible in the editor.
 await loadMemberPermissionEditor();
 if(error)throw error;
 if(!data?.ok)throw Error("No se pudo guardar el permiso.");
 // Keep the append-only audit panel in sync with the successful mutation.
 await refreshMemberPermissionAudit();
}

async function updateMemberRole(memberId,newRole){if(!["viewer","operator","manager","admin"].includes(newRole))throw Error("Rol no válido");const {error}=await client.rpc("set_organization_member_role",{_organization_id:activeOrg.id,_member_user_id:memberId,_role:newRole});if(error)throw error;await refreshMembers()}
async function openBillingPortal(){const {data,error}=await client.functions.invoke("create-portal-session",{body:{organization_id:activeOrg.id}});if(error)throw error;if(data?.url)location.assign(data.url);else throw Error(data?.error||"Stripe no está configurado")}
async function refreshCloudTasks(){
 const box=$("saasCloudTasks");if(!box)return;
 if(!activeOrg){box.innerHTML='<div class="saas-empty">Selecciona una organización.</div>';const audit=$("saasAutomationAudit");if(audit)audit.innerHTML='<div class="saas-empty">Selecciona una organización.</div>';return}
 const {data,error}=await client.from("automation_tasks").select("id,task_type,title,evidence,proposed_action,priority,status,due_at,created_at").eq("organization_id",activeOrg.id).in("status",["pending","approved","in_progress"]).order("created_at",{ascending:false}).limit(50);
 if(error){box.innerHTML='<div class="saas-empty">'+safe(error.message)+"</div>";return}
 const labels={overdue_service_task:"Tarea vencida",overdue_service_project:"Hito vencido",service_project_deadline:"Hito próximo",overdue_service_invoice:"Factura vencida",service_invoice_due_soon:"Factura próxima a vencer",replenishment:"Reposición",excess_stock:"Exceso de inventario",data_quality:"Calidad de datos",supplier_declared_risk:"Riesgo de proveedor",late_order_followup:"Pedido retrasado"};
 const priority={critical:"Crítica",high:"Alta",normal:"Normal",low:"Baja"};
 const euro=value=>new Intl.NumberFormat("es-ES",{style:"currency",currency:"EUR",maximumFractionDigits:2}).format(Number(value)||0);
 const detail=t=>{const e=t.evidence||{};const parts=[e.sku||e.supplier_name||e.order_reference||e.invoice_number||e.task_title||e.project_title||"",e.customer_name||"",e.due_date?"Vence "+new Date(e.due_date+"T12:00:00").toLocaleDateString("es-ES"):""];if(Number.isFinite(Number(e.outstanding_amount)))parts.push("Por cobrar "+euro(e.outstanding_amount));if(Number.isFinite(Number(e.coverage_days)))parts.push("Cobertura "+Number(e.coverage_days).toFixed(1)+" días");return parts.filter(Boolean).map(safe).join(" · ")};
 box.innerHTML=(data||[]).map(t=>{
  const canApprove=t.status==="pending"&&["owner","admin","manager"].includes(role);
  const canSend=t.status==="approved"&&["owner","admin","manager","operator"].includes(role)&&t.task_type==="late_order_followup"&&!!t.evidence?.supplier_email;
  const status=t.status==="approved"?"Aprobada":t.status==="in_progress"?"En curso":"Pendiente";
  const label=labels[t.task_type]||t.task_type;
  return '<div class="saas-list-item"><div style="min-width:0;flex:1"><b>'+safe(t.title)+'</b><small>'+safe(label)+' · Prioridad '+safe(priority[t.priority]||t.priority)+' · '+new Date(t.created_at).toLocaleString("es-ES")+'</small><small>'+detail(t)+'</small><small>La aprobación registra la decisión; no ejecuta cambios automáticamente.</small></div><div class="saas-row" style="flex:0 0 auto">'+(canApprove?'<button class="btn small primary" data-cloud-task-approve="'+safe(t.id)+'">Aprobar revisión</button>':'')+(canSend?'<button class="btn small" data-cloud-task-send="'+safe(t.id)+'">Enviar email aprobado</button>':'')+(t.status==="pending"&&canApprove?'<button class="btn small ghost" data-cloud-task-dismiss="'+safe(t.id)+'">Descartar</button>':'')+'<span class="saas-status '+(t.status==="approved"?"good":"warn")+'">'+safe(status)+'</span></div></div>'
 }).join("")||'<div class="saas-empty">No hay tareas cloud pendientes. Ejecuta el motor para detectar excepciones operativas.</div>';
 await refreshAutomationAudit();
}
async function setCloudTaskStatus(id,status){if(!["approved","dismissed"].includes(status))throw Error("Invalid task status");const {data,error}=await client.rpc("decide_automation_task",{_organization_id:activeOrg.id,_task_id:id,_decision:status,_reason:null});if(error)throw error;if(!data?.ok)throw Error(data?.error||"No se pudo registrar la decisión");await refreshCloudTasks();await refreshAutomationAudit();await refreshCommandCenter()}
async function refreshAutomationAudit(){
 const box=$("saasAutomationAudit");if(!box||!activeOrg)return;
 const types=["automation_task_approved","automation_task_dismissed","automation_action_succeeded","automation_action_failed","automation_action_unknown","automation_execution_reconciled_sent","automation_execution_reconciled_not_sent"];
 const {data,error}=await client.from("activity_events").select("event_type,summary,created_at,metadata").eq("organization_id",activeOrg.id).in("event_type",types).order("created_at",{ascending:false}).limit(12);
 if(error){box.innerHTML='<div class="saas-empty">No se pudo cargar la auditoría: '+safe(error.message)+'</div>';return}
 const labels={automation_task_approved:"Aprobación",automation_task_dismissed:"Recomendación descartada",automation_action_succeeded:"Acción completada",automation_action_failed:"Acción fallida",automation_action_unknown:"Resultado por confirmar",automation_execution_reconciled_sent:"Envío reconciliado",automation_execution_reconciled_not_sent:"No envío reconciliado"};
 const events=(data||[]).map(e=>'<div class="saas-list-item"><div style="min-width:0;flex:1"><b>'+safe(labels[e.event_type]||e.event_type)+'</b><small>'+safe(e.summary||"")+'</small></div><small>'+new Date(e.created_at).toLocaleString("es-ES")+'</small></div>').join("");
 let reconciliation="";
 if(["owner","admin","manager"].includes(role)){
  const {data:executions,error:executionError}=await client.from("automation_action_executions").select("id,task_id,action_type,status,started_at,provider_reference,error_summary").eq("organization_id",activeOrg.id).in("status",["claimed","unknown"]).order("started_at",{ascending:false}).limit(20);
  if(executionError){
   reconciliation='<div class="saas-note">La consola de reconciliación estará disponible cuando se aplique la migración 202612080003 en Supabase.</div>';
  }else if((executions||[]).length){
   reconciliation='<div class="panelhead" style="margin-top:16px"><div><span class="future-kicker">05D / EXECUTION RECOVERY</span><h3>Ejecuciones que requieren revisión</h3><div class="sub">No se reenvía nada desde esta consola. Espera al menos 10 minutos si la ejecución sigue en curso y comprueba el resultado en el proveedor antes de registrar una conclusión.</div></div></div>'+
   (executions||[]).map(x=>{
    const canResolve=["owner","admin"].includes(role);
    return '<div class="saas-list-item"><div style="min-width:0;flex:1"><b>Correo a proveedor · '+safe(x.status==="unknown"?"Resultado desconocido":"Ejecución interrumpida")+'</b><small>Task '+safe(x.task_id.slice(0,8))+' · '+new Date(x.started_at).toLocaleString("es-ES")+'</small><small>'+safe(x.error_summary||"Sin detalle de error")+(x.provider_reference?" · Ref. "+safe(x.provider_reference):"")+'</small></div><div class="saas-row" style="flex:0 0 auto">'+(canResolve?'<button class="btn small primary" data-execution-reconcile-sent="'+safe(x.id)+'">Confirmar enviado</button><button class="btn small ghost" data-execution-reconcile-not-sent="'+safe(x.id)+'">Confirmar no enviado</button>':'<span class="saas-status warn">Requiere owner/admin</span>')+'</div></div>';
   }).join("");
  }else{
   reconciliation='<div class="saas-note">No hay ejecuciones ambiguas pendientes de reconciliación.</div>';
  }
 }
 box.innerHTML=(events||'<div class="saas-empty">Todavía no hay decisiones ni ejecuciones registradas.</div>')+reconciliation;
}
async function reconcileCloudExecution(id,outcome){
 if(!["owner","admin"].includes(role))throw Error("Solo owner o admin pueden reconciliar ejecuciones.");
 const evidence=prompt("Describe la evidencia comprobada en el panel del proveedor (mínimo 20 caracteres):");
 if(evidence===null)return;
 if(evidence.trim().length<20)throw Error("La evidencia debe tener al menos 20 caracteres.");
 let providerReference=null;
 if(outcome==="confirmed_sent"){
  providerReference=prompt("Introduce la referencia del mensaje en el proveedor:");
  if(providerReference===null)return;
  if(!providerReference.trim())throw Error("La referencia del proveedor es obligatoria para confirmar un envío.");
 }
 const {data,error}=await client.rpc("reconcile_automation_action_execution",{
  _organization_id:activeOrg.id,_execution_id:id,_outcome:outcome,
  _evidence:evidence.trim(),_provider_reference:providerReference?.trim()||null
 });
 if(error)throw error;
 if(!data?.ok)throw Error(data?.error||"No se pudo registrar la reconciliación.");
 await refreshCloudTasks();
 await refreshAutomationAudit();
 await refreshCommandCenter();
}
async function runCloudAutomations(){if(!active())throw Error("Inicia sesión y selecciona una organización.");const {data,error}=await client.functions.invoke("run-automations",{body:{organization_id:activeOrg.id}});if(error)throw error;if(data?.error)throw Error(data.error);await refreshCloudTasks();await refreshAutomationAudit();await refreshAutomationUsage();await refreshCommandCenter();note("saasSyncNote","Análisis cloud completado. "+((data?.summary||[])[0]?.created??0)+" tareas nuevas.");}
async function sendCloudTaskEmail(id){if(!confirm("Se enviará el borrador aprobado al proveedor. El destinatario, asunto y texto no se pueden modificar después de la aprobación. ¿Continuar?"))return;const {data,error}=await client.functions.invoke("send-supplier-email",{body:{organization_id:activeOrg.id,task_id:id}});if(error)throw error;if(data?.error)throw Error(data.error);await refreshCloudTasks();await refreshAutomationAudit();await refreshAutomationUsage();await refreshCommandCenter()}
function handle(promise,successId,successText){promise.then(()=>{if(successId)note(successId,successText||"Operación completada.")}).catch(e=>{console.error("STOCKPULSE SaaS:",e);const msg=e.message||"Error inesperado";if(successId)note(successId,"Error: "+msg);else alert(msg)})}
$("saasConfigForm")?.addEventListener("submit",e=>{e.preventDefault();try{const c={url:$("saasProjectUrl").value.trim().replace(/\/$/,""),key:$("saasAnonKey").value.trim()};connect(c).catch(err=>{note("saasConnectionNote","No se pudo conectar: "+err.message);status("ERROR DE CONEXIÓN","bad")})}catch(err){note("saasConnectionNote",err.message)}});
$("saasDisconnect")?.addEventListener("click",()=>{if(!confirm("Desconectar este navegador de Supabase? La sesión se cerrará, pero los datos locales no se borrarán."))return;client?.auth.signOut();client=null;user=null;activeOrg=null;orgs=[];role=null;localStorage.removeItem(CONFIG_KEY);localStorage.removeItem(ORG_KEY);setAuthUi();renderOrgSelect();note("saasConnectionNote","Desconectado. Los datos locales siguen intactos.")});
$("saasAuthForm")?.addEventListener("submit",e=>{e.preventDefault();if(!client){note("saasAuthNote","Configura primero la conexión de Supabase.");return}handle(login($("saasEmail").value.trim(),$("saasPassword").value),"saasAuthNote","Sesión iniciada.")});
$("saasSignup")?.addEventListener("click",()=>{if(!client)return note("saasAuthNote","Configura primero Supabase.");$("saasOnboardingFields").hidden=false;$("saasSignupCompany").focus();note("saasAuthNote","Completa el nombre y la actividad de tu empresa para crear tu espacio.")});$("saasCancelSignup")?.addEventListener("click",()=>{$("saasOnboardingFields").hidden=true});$("saasCompleteSignup")?.addEventListener("click",()=>{const email=$("saasEmail").value.trim(),password=$("saasPassword").value,company=$("saasSignupCompany").value.trim(),type=$("saasSignupBusinessType").value;if(!email||!$("saasAuthForm").reportValidity())return;if(password.length<8)return note("saasAuthNote","La contraseña debe tener al menos 8 caracteres.");if(company.length<2)return note("saasAuthNote","Escribe el nombre de tu empresa.");if(!type)return note("saasAuthNote","Selecciona el tipo de empresa.");handle(signup(email,password,company,type),"saasAuthNote")});
$("saasLogout")?.addEventListener("click",()=>handle(client.auth.signOut().then(()=>{user=null;orgs=[];activeOrg=null;role=null;renderOrgSelect();setAuthUi()}),"saasAuthNote","Sesión cerrada."));
$("saasOrgForm")?.addEventListener("submit",e=>{e.preventDefault();handle(createOrg($("saasOrgName").value.trim(),$("saasOrgBusinessType").value).then(()=>$("saasOrgName").value=""),"saasSyncNote","Organización creada.")});$("saasOrgProfileForm")?.addEventListener("submit",e=>{e.preventDefault();handle(updateOrganizationProfile($("saasOrgProfileType").value),"saasSyncNote")});
$("saasOrgSelect")?.addEventListener("change",()=>{activeOrg=orgs.find(o=>o.id===$("saasOrgSelect").value)||null;role=activeOrg?.role||null;if(activeOrg)localStorage.setItem(ORG_KEY,activeOrg.id);applyOrganizationProfile();refreshMembers().then(refreshSnapshotMeta).then(refreshCommandCenter).then(refreshCloudTasks).then(refreshBilling).catch(e=>note("saasSyncNote",e.message));setButtons()});
$("saasReloadOrgs")?.addEventListener("click",()=>handle(refreshOrgs(),"saasSyncNote","Organizaciones actualizadas."));
$("saasPush")?.addEventListener("click",()=>{if(!confirm("Subirás una copia de los datos locales a la organización "+(activeOrg?.name||"")+" . Esta acción reemplazará la copia cloud anterior. ¿Continuar?"))return;handle(pushSnapshot(),"saasSyncNote")});
$("saasPull")?.addEventListener("click",()=>handle(pullSnapshot(),"saasSyncNote"));
$("saasInviteForm")?.addEventListener("submit",e=>{e.preventDefault();const email=$("saasInviteEmail").value.trim(),r=$("saasInviteRole").value;handle(invite(email,r).then(()=>$("saasInviteEmail").value=""),"saasSyncNote","Invitación enviada.")});
document.querySelectorAll("[data-saas-plan]").forEach(b=>b.addEventListener("click",()=>handle(checkout(b.dataset.saasPlan),"saasBillingStatus")));
$("saasRefreshTasks")?.addEventListener("click",()=>refreshCloudTasks().catch(e=>note("saasSyncNote",e.message)));$("saasRunCloudAutomations")?.addEventListener("click",()=>handle(runCloudAutomations(),"saasSyncNote","Análisis cloud completado."));$("saasMembers")?.addEventListener("change",e=>{const sel=e.target.closest("[data-member-role]");if(sel)handle(updateMemberRole(sel.dataset.memberRole,sel.value),"saasSyncNote","Rol actualizado.")});$("saasPermissionMember")?.addEventListener("change",()=>loadMemberPermissionEditor().catch(e=>note("saasPermissionNote",e.message)));$("saasPermissionEditor")?.addEventListener("change",e=>{const control=e.target.closest("[data-member-permission]");if(control)handle(setMemberPermission(control.dataset.memberPermission,control.checked),"saasPermissionNote","Permiso actualizado.")});$("saasBillingPortal")?.addEventListener("click",()=>handle(openBillingPortal(),"saasBillingStatus"));$("saasCloudTasks")?.addEventListener("click",e=>{const a=e.target.closest("[data-cloud-task-approve]"),d=e.target.closest("[data-cloud-task-dismiss]"),m=e.target.closest("[data-cloud-task-send]");if(a)handle(setCloudTaskStatus(a.dataset.cloudTaskApprove,"approved"),"saasSyncNote","Tarea aprobada.");if(d)handle(setCloudTaskStatus(d.dataset.cloudTaskDismiss,"dismissed"),"saasSyncNote","Tarea descartada.");if(m)handle(sendCloudTaskEmail(m.dataset.cloudTaskSend),"saasSyncNote","Correo enviado.")});$("saasAutomationAudit")?.addEventListener("click",e=>{const sent=e.target.closest("[data-execution-reconcile-sent]"),notSent=e.target.closest("[data-execution-reconcile-not-sent]");if(sent)handle(reconcileCloudExecution(sent.dataset.executionReconcileSent,"confirmed_sent"),"saasSyncNote","Ejecución reconciliada.");if(notSent)handle(reconcileCloudExecution(notSent.dataset.executionReconcileNotSent,"confirmed_not_sent"),"saasSyncNote","Ejecución reconciliada.")});window.stockpulseSaasRefresh=()=>{setAuthUi();if(client&&user)refreshOrgs().catch(e=>note("saasAuthNote",e.message))};
async function boot(){const c=config();if(c){$("saasProjectUrl").value=c.url||"";$("saasAnonKey").value=c.key||"";try{await connect(c,false)}catch(e){note("saasConnectionNote","No se pudo restaurar la conexión: "+e.message);status("REVISAR CONFIGURACIÓN","bad")}}else setAuthUi()}
$("saasCommandRefresh")?.addEventListener("click",()=>refreshCommandCenter().catch(e=>note("saasCommandHealth",e.message)));
boot();
})();