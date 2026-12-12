import { createClient } from "npm:@supabase/supabase-js@2";
import * as XLSX from "npm:xlsx@0.18.5";

const allowedOrigin = Deno.env.get("APP_BASE_URL") || "*";
const cors = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: cors });
const text = (value: unknown) => String(value ?? "").trim();
const safeError = (error: unknown) =>
  error instanceof Error ? error.message.slice(0, 400) : "Unexpected integration error";

function decodeBase64(value: string): Uint8Array {
  const raw = atob(value);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
function encodeBase64(value: Uint8Array): string {
  let binary = "";
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary);
}
async function cryptoKey() {
  const encoded = Deno.env.get("INTEGRATION_ENCRYPTION_KEY") || "";
  const bytes = decodeBase64(encoded);
  if (bytes.length !== 32) throw new Error("INTEGRATION_ENCRYPTION_KEY must be a base64-encoded 32-byte key");
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}
async function encryptSecret(value: unknown): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await cryptoKey();
  const clear = new TextEncoder().encode(JSON.stringify(value));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, clear);
  return "v1." + encodeBase64(iv) + "." + encodeBase64(new Uint8Array(cipher));
}
async function decryptSecret(value: string): Promise<any> {
  const [version, ivText, cipherText] = value.split(".");
  if (version !== "v1" || !ivText || !cipherText) throw new Error("Unsupported encrypted credential format");
  const clear = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decodeBase64(ivText) },
    await cryptoKey(),
    decodeBase64(cipherText),
  );
  return JSON.parse(new TextDecoder().decode(clear));
}
function validStoreUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash)
    throw new Error("La tienda debe usar una URL HTTPS válida, sin credenciales ni parámetros.");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
      host.endsWith(".internal") || host.endsWith(".test") || host === "metadata.google.internal" ||
      /^127\./.test(host) || host === "0.0.0.0" || host === "::1" ||
      /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host))
    throw new Error("La URL de la tienda no puede apuntar a una dirección local o privada.");
  return url;
}
async function assertPublicDns(host: string) {
  const records = await Promise.all([
    Deno.resolveDns(host, "A").catch(() => [] as string[]),
    Deno.resolveDns(host, "AAAA").catch(() => [] as string[]),
  ]);
  const ips = records.flat();
  if (!ips.length) throw new Error("No se pudo resolver el dominio de la tienda.");
  const privateV4 = (ip: string) => /^127\.|^10\.|^192\.168\.|^169\.254\.|^0\.|^172\.(1[6-9]|2\d|3[01])\./.test(ip);
  const privateV6 = (ip: string) => ip === "::1" || ip === "::" || /^f[cd]/i.test(ip) || /^fe[89ab]/i.test(ip);
  if (ips.some((ip) => privateV4(ip) || privateV6(ip)))
    throw new Error("El dominio de la tienda resuelve a una dirección privada; conexión bloqueada.");
}
async function fetchWoo(url: URL, key: string, secret: string, resource: string, page: number) {
  const endpoint = new URL(url.toString());
  endpoint.pathname = endpoint.pathname.replace(/\/$/, "") + "/wp-json/wc/v3/" + resource;
  endpoint.search = new URLSearchParams({ per_page: "100", page: String(page), orderby: "id", order: "asc" }).toString();
  const response = await fetch(endpoint, {
    headers: { Authorization: "Basic " + btoa(key + ":" + secret), Accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  const body = await response.text();
  if (!response.ok) throw new Error("WooCommerce " + resource + " devolvió HTTP " + response.status + ": " + body.slice(0, 180));
  let data: any;
  try { data = JSON.parse(body); } catch { throw new Error("WooCommerce devolvió una respuesta no JSON."); }
  if (!Array.isArray(data)) throw new Error("Respuesta inesperada de WooCommerce.");
  return data;
}
async function fetchWooPages(url: URL, key: string, secret: string, resource: string) {
  const all: any[] = [];
  for (let page = 1; page <= 5; page++) {
    const rows = await fetchWoo(url, key, secret, resource, page);
    all.push(...rows);
    if (rows.length < 100) break;
    if (page === 5 && rows.length === 100) throw new Error("La tienda supera el límite seguro de 500 registros por recurso. Reduce el catálogo o amplía la paginación antes de sincronizar.");
  }
  return all;
}
function asDate(value: unknown) {
  const raw = text(value);
  return /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(0, 10) : "";
}
async function saveConnection(db: any, orgId: string, provider: string, displayName: string, secret: unknown, scopes: string[]) {
  // Encrypt before creating/updating a visible connection record. A missing key
  // must never leave a connection marked as connected without stored credentials.
  const ciphertext = await encryptSecret(secret);
  const { data: row, error } = await db.from("integration_connections")
    .upsert({
      organization_id: orgId, provider, display_name: displayName,
      status: "pending", granted_scopes: scopes, last_error: null, updated_at: new Date().toISOString(),
    }, { onConflict: "organization_id,provider,display_name" })
    .select("id,provider,display_name,status,last_synced_at,updated_at").single();
  if (error) throw error;
  const { error: secretError } = await db.from("integration_credentials").upsert({
    organization_id: orgId, connection_id: row.id, secret_ciphertext: ciphertext, key_version: 1, updated_at: new Date().toISOString(),
  }, { onConflict: "organization_id,connection_id" });
  if (secretError) {
    await db.from("integration_connections").update({ status: "error", last_error: "No se pudieron guardar las credenciales cifradas." }).eq("organization_id", orgId).eq("id", row.id);
    throw secretError;
  }
  const { data: connected, error: readyError } = await db.from("integration_connections")
    .update({ status: "connected", secret_reference: "integration_credentials:" + row.id, last_error: null, updated_at: new Date().toISOString() })
    .eq("organization_id", orgId).eq("id", row.id)
    .select("id,provider,display_name,status,last_synced_at,updated_at").single();
  if (readyError) throw readyError;
  return connected;
}
async function loadCredential(db: any, orgId: string, connectionId: string) {
  const { data: row, error } = await db.from("integration_connections")
    .select("id,provider,display_name,status").eq("organization_id", orgId).eq("id", connectionId).single();
  if (error) throw error;
  const { data: secret, error: secretError } = await db.from("integration_credentials")
    .select("secret_ciphertext").eq("organization_id", orgId).eq("connection_id", connectionId).single();
  if (secretError) throw secretError;
  return { row, secret: await decryptSecret(secret.secret_ciphertext) };
}
async function wooConnect(input: any, db: any, orgId: string) {
  const url = validStoreUrl(text(input.store_url));
  await assertPublicDns(url.hostname);
  const key = text(input.consumer_key), secret = text(input.consumer_secret);
  if (!key.startsWith("ck_") || !secret.startsWith("cs_")) throw new Error("Introduce una Consumer Key y Consumer Secret válidas de WooCommerce.");
  const probe = await fetchWoo(url, key, secret, "products", 1);
  const displayName = text(input.display_name) || url.hostname;
  const row = await saveConnection(db, orgId, "woocommerce", displayName, {
    store_url: url.toString().replace(/\/$/, ""), consumer_key: key, consumer_secret: secret,
  }, ["read:products", "read:orders"]);
  return { connection: row, store: url.hostname, sample_products: probe.length };
}
async function slackConnect(input: any, db: any, orgId: string) {
  const webhook = new URL(text(input.webhook_url));
  if (webhook.protocol !== "https:" || webhook.hostname !== "hooks.slack.com" ||
      !/^\/services\/[A-Z0-9]+\/[A-Z0-9]+\/[A-Za-z0-9]+$/.test(webhook.pathname))
    throw new Error("Introduce una URL válida de Slack Incoming Webhooks.");
  const displayName = text(input.display_name) || "Slack";
  const row = await saveConnection(db, orgId, "slack", displayName, { webhook_url: webhook.toString() }, ["incoming-webhook"]);
  return { connection: row };
}

function validShopifyDomain(raw: string): string {
  const domain = text(raw).toLowerCase().replace(/^https?:\/\//, "").replace(/\/$/, "");
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(domain)) throw new Error("Introduce el dominio tienda.myshopify.com de Shopify.");
  return domain;
}
async function shopifyConnect(input: any, db: any, orgId: string) {
  const domain = validShopifyDomain(text(input.shop_domain));
  const token = text(input.access_token);
  if (!/^shpat_[A-Za-z0-9_-]{20,}$/.test(token)) throw new Error("El token Admin API de Shopify no tiene un formato válido.");
  const response = await fetch("https://" + domain + "/admin/api/2025-10/shop.json", {
    headers: { "X-Shopify-Access-Token": token, Accept: "application/json" },
    redirect: "error", signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Shopify rechazó la conexión (HTTP " + response.status + "). Comprueba el token y los permisos read_products.");
  const body = await response.json();
  const name = text(body?.shop?.name) || domain;
  const connection = await saveConnection(db, orgId, "shopify", text(input.display_name) || name,
    { shop_domain: domain, access_token: token }, ["read_products", "read_inventory"]);
  return { connection, shop: name };
}
async function shopifySync(db: any, orgId: string, userId: string | null, connectionId: string) {
  const { row, secret } = await loadCredential(db, orgId, connectionId);
  if (row.provider !== "shopify" || row.status !== "connected") throw new Error("La conexión seleccionada no es Shopify activa.");
  const domain = validShopifyDomain(secret.shop_domain);
  const response = await fetch("https://" + domain + "/admin/api/2025-10/products.json?limit=250", {
    headers: { "X-Shopify-Access-Token": secret.access_token, Accept: "application/json" },
    redirect: "error", signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error("Shopify products API devolvió HTTP " + response.status);
  const body = await response.json(), remote = Array.isArray(body.products) ? body.products : [];
  const { data: snapshot, error } = await db.from("workspace_snapshots").select("payload,version").eq("organization_id", orgId).maybeSingle();
  if (error) throw error;
  if (!snapshot?.payload) throw new Error("Sube primero una copia cloud de tu espacio de trabajo.");
  const payload = snapshot.payload, products = Array.isArray(payload.products) ? payload.products : [];
  const bySku = new Map<string, any>(products.map((p: any) => [text(p.sku).toLowerCase(), p]));
  let imported = 0, stockUpdated = 0;
  for (const product of remote) for (const variant of (product.variants || [])) {
    const sku = text(variant.sku) || "SHOPIFY-" + variant.id, key = sku.toLowerCase();
    let local = bySku.get(key);
    const tracked = variant.inventory_management !== null && variant.inventory_quantity !== null;
    if (!local) {
      local = { id: "shopify-" + variant.id, sku, name: text(product.title) + ((product.variants || []).length > 1 ? " · " + text(variant.title) : ""),
        category: text(product.product_type), stock: tracked ? Math.max(0, Number(variant.inventory_quantity) || 0) : 0,
        cost: 0, price: Number(variant.price) || 0, daily: 0, lead: 0, supplier: "", incoming: 0, buffer: 0, sold7: [],
        externalSource: "shopify", externalId: String(variant.id) };
      products.push(local); bySku.set(key, local);
    } else {
      local.name = text(product.title) || local.name;
      if (tracked) { local.stock = Math.max(0, Number(variant.inventory_quantity) || 0); stockUpdated++; }
      local.price = Number(variant.price) || local.price;
      local.externalSource = "shopify"; local.externalId = String(variant.id);
    }
    imported++;
  }
  payload.products = products;
  const nextVersion = Number(snapshot.version || 0) + 1;
  const { data: saved, error: saveError } = await db.from("workspace_snapshots").update({ payload, version: nextVersion, updated_by: userId, updated_at: new Date().toISOString() })
    .eq("organization_id", orgId).eq("version", snapshot.version).select("version").maybeSingle();
  if (saveError) throw saveError;
  if (!saved) throw new Error("La copia cloud cambió durante la sincronización. Vuelve a intentarlo.");
  const now = new Date().toISOString();
  await db.from("integration_connections").update({ last_synced_at: now, last_error: null, updated_at: now }).eq("organization_id", orgId).eq("id", connectionId);
  await db.from("activity_events").insert({ organization_id: orgId, actor_id: userId, event_type: "integration_sync_completed", entity_type: "integration_connection", entity_id: connectionId,
    summary: "Shopify sincronizado: " + imported + " variantes", metadata: { provider: "shopify", variants: imported, stock_values_updated: stockUpdated, snapshot_version: nextVersion } });
  return { variants: imported, stock_values_updated: stockUpdated, snapshot_version: nextVersion, note: "Importación de la primera página (máximo 250 productos). Las ventas históricas no se importan en esta versión." };
}

function b64url(bytes: Uint8Array): string {
  let binary = ""; for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\\+/g, "-").replace(/\\//g, "_");
}
function pemBytes(pem: string): Uint8Array {
  const clean = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\\s/g, "");
  return Uint8Array.from(atob(clean), (char) => char.charCodeAt(0));
}
async function googleAccessToken(serviceAccount: any): Promise<string> {
  const email = text(serviceAccount.client_email), key = text(serviceAccount.private_key);
  if (!email.endsWith(".iam.gserviceaccount.com") || !key.includes("BEGIN PRIVATE KEY"))
    throw new Error("El JSON debe ser una clave de cuenta de servicio de Google válida.");
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(new TextEncoder().encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claims = b64url(new TextEncoder().encode(JSON.stringify({ iss: email, scope: "https://www.googleapis.com/auth/spreadsheets.readonly", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })));
  const unsigned = header + "." + claims;
  const privateKey = await crypto.subtle.importKey("pkcs8", pemBytes(key), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", privateKey, new TextEncoder().encode(unsigned)));
  const assertion = unsigned + "." + b64url(signature);
  const response = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }), redirect: "error", signal: AbortSignal.timeout(15000) });
  const result = await response.json();
  if (!response.ok || !result.access_token) throw new Error("Google no pudo emitir un token de acceso. Revisa la clave de servicio y la API de Sheets.");
  return result.access_token;
}
function validSpreadsheetId(value: string): string {
  const id = text(value);
  if (!/^[A-Za-z0-9_-]{20,}$/.test(id)) throw new Error("Introduce un ID de Google Spreadsheet válido.");
  return id;
}
async function googleSheetsConnect(input: any, db: any, orgId: string) {
  const spreadsheetId = validSpreadsheetId(input.spreadsheet_id);
  let serviceAccount: any;
  try { serviceAccount = JSON.parse(text(input.service_account_json)); } catch { throw new Error("El JSON de cuenta de servicio no es válido."); }
  const token = await googleAccessToken(serviceAccount);
  const response = await fetch("https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(spreadsheetId) + "?fields=spreadsheetId,properties.title", {
    headers: { Authorization: "Bearer " + token }, redirect: "error", signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error("Google Sheets no permitió leer el documento (HTTP " + response.status + "). Compártelo con el correo de la cuenta de servicio y activa Sheets API.");
  const sheet = await response.json();
  const range = text(input.range) || "A:Z";
  if (!/^[A-Za-z0-9_ !:$.'-]{1,120}$/.test(range)) throw new Error("El rango de Google Sheets contiene caracteres no permitidos.");
  const valuesUrl = "https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(spreadsheetId) + "/values/" + encodeURIComponent(range);
  const valuesResponse = await fetch(valuesUrl, { headers: { Authorization: "Bearer " + token }, redirect: "error", signal: AbortSignal.timeout(15000) });
  const valuesResult = await valuesResponse.json();
  if (!valuesResponse.ok) throw new Error("No se pudo leer el rango seleccionado de Google Sheets (HTTP " + valuesResponse.status + ").");
  const header = (valuesResult.values || [])[0] || [];
  const normalized = header.map((v:any) => text(v).normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,""));
  if (!["sku","referencia","codigo","product_sku"].some(x=>normalized.includes(x)) ||
      !["nombre","name","producto","product"].some(x=>normalized.includes(x)) ||
      !["stock","existencias","cantidad","quantity"].some(x=>normalized.includes(x)))
    throw new Error("La primera fila del rango debe contener las columnas SKU, Nombre y Stock.");
  const connection = await saveConnection(db, orgId, "google_sheets", text(input.display_name) || text(sheet.properties?.title) || "Google Sheets",
    { spreadsheet_id: spreadsheetId, service_account: serviceAccount, range }, ["spreadsheets.readonly"]);
  return { connection, spreadsheet: text(sheet.properties?.title), columns_validated: true };
}
async function googleSheetsSync(db: any, orgId: string, userId: string | null, connectionId: string) {
  const { row, secret } = await loadCredential(db, orgId, connectionId);
  if (row.provider !== "google_sheets" || row.status !== "connected") throw new Error("La conexión seleccionada no es Google Sheets activa.");
  const token = await googleAccessToken(secret.service_account);
  const range = text(secret.range) || "A:Z";
  if (!/^[A-Za-z0-9_ !:$.'-]{1,120}$/.test(range)) throw new Error("El rango de Google Sheets contiene caracteres no permitidos.");
  const url = "https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(validSpreadsheetId(secret.spreadsheet_id)) + "/values/" + encodeURIComponent(range);
  const response = await fetch(url, { headers: { Authorization: "Bearer " + token }, redirect: "error", signal: AbortSignal.timeout(20000) });
  const result = await response.json();
  if (!response.ok) throw new Error("Google Sheets devolvió HTTP " + response.status + ". Comprueba permisos y rango.");
  const values: any[] = Array.isArray(result.values) ? result.values : [];
  if (values.length < 2) throw new Error("La hoja no contiene filas de datos debajo de la cabecera.");
  if (values.length > 2001) throw new Error("El rango contiene más de 2.000 filas de datos. Divide la hoja en rangos más pequeños antes de sincronizar.");
  const norm = (v: any) => text(v).normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const headers = values[0].map(norm), index = (...keys: string[]) => headers.findIndex((h: string) => keys.includes(h));
  const skuCol = index("sku","referencia","codigo","product_sku"), nameCol = index("nombre","name","producto","product"), stockCol = index("stock","existencias","cantidad","quantity"), priceCol = index("precio","price"), categoryCol = index("categoria","category"), dailyCol = index("demanda_diaria","daily_demand","ventas_diarias"), leadCol = index("plazo","lead_time","lead_time_days");
  if (skuCol < 0 || nameCol < 0 || stockCol < 0) throw new Error("La hoja debe incluir cabeceras SKU, Nombre y Stock. Precio, Categoría, Demanda diaria y Plazo son opcionales.");
  const { data: snapshot, error } = await db.from("workspace_snapshots").select("payload,version").eq("organization_id", orgId).maybeSingle();
  if (error) throw error;
  if (!snapshot?.payload) throw new Error("Sube primero una copia cloud de tu espacio de trabajo.");
  const payload = snapshot.payload, products = Array.isArray(payload.products) ? payload.products : [];
  const bySku = new Map<string, any>(products.map((p: any) => [text(p.sku).toLowerCase(), p]));
  const number = (v: any) => { const n = Number(String(v ?? "").replace(",", ".")); return Number.isFinite(n) ? n : null; };
  let created = 0, updated = 0;
  for (const valuesRow of values.slice(1, 2001)) {
    const sku = text(valuesRow[skuCol]); if (!sku) continue;
    const key = sku.toLowerCase(); let product = bySku.get(key);
    if (!product) { product = { id: "sheets-" + b64url(new TextEncoder().encode(sku)), sku, name: text(valuesRow[nameCol]) || sku, stock: 0, cost: 0, price: 0, daily: 0, lead: 0, incoming: 0, buffer: 0, sold7: [], externalSource: "google_sheets" }; products.push(product); bySku.set(key, product); created++; } else updated++;
    product.name = text(valuesRow[nameCol]) || product.name;
    const stock = number(valuesRow[stockCol]); if (stock !== null) product.stock = Math.max(0, stock);
    if (priceCol >= 0) { const price = number(valuesRow[priceCol]); if (price !== null) product.price = price; }
    if (categoryCol >= 0 && text(valuesRow[categoryCol])) product.category = text(valuesRow[categoryCol]);
    if (dailyCol >= 0) { const daily = number(valuesRow[dailyCol]); if (daily !== null) product.daily = Math.max(0, daily); }
    if (leadCol >= 0) { const lead = number(valuesRow[leadCol]); if (lead !== null) product.lead = Math.max(0, lead); }
    product.externalSource = "google_sheets";
  }
  payload.products = products;
  const nextVersion = Number(snapshot.version || 0) + 1;
  const { data: saved, error: saveError } = await db.from("workspace_snapshots").update({ payload, version: nextVersion, updated_by: userId, updated_at: new Date().toISOString() }).eq("organization_id", orgId).eq("version", snapshot.version).select("version").maybeSingle();
  if (saveError) throw saveError; if (!saved) throw new Error("La copia cloud cambió durante la sincronización. Vuelve a intentarlo.");
  const now = new Date().toISOString();
  await db.from("integration_connections").update({ last_synced_at: now, last_error: null, updated_at: now }).eq("organization_id", orgId).eq("id", connectionId);
  await db.from("activity_events").insert({ organization_id: orgId, actor_id: userId, event_type: "integration_sync_completed", entity_type: "integration_connection", entity_id: connectionId, summary: "Google Sheets sincronizado: " + (created + updated) + " productos", metadata: { provider: "google_sheets", created, updated, snapshot_version: nextVersion } });
  return { created, updated, rows: Math.min(values.length - 1, 2000), snapshot_version: nextVersion, note: "Importación de solo lectura; los cambios en STOCKPULSE no se escriben de vuelta en la hoja." };
}


async function microsoftGraphToken(secret:any,db:any,orgId:string,connectionId:string) {
  if (Number(secret.expires_at||0) > Date.now()+120000) return String(secret.access_token||"");
  const clientId=Deno.env.get("MICROSOFT_CLIENT_ID")||"",clientSecret=Deno.env.get("MICROSOFT_CLIENT_SECRET")||"",tenant=Deno.env.get("MICROSOFT_TENANT_ID")||"common";
  if(!clientId||!clientSecret)throw new Error("Configura MICROSOFT_CLIENT_ID y MICROSOFT_CLIENT_SECRET en Supabase Function Secrets.");
  const response=await fetch("https://login.microsoftonline.com/"+tenant+"/oauth2/v2.0/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
    body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,grant_type:"refresh_token",refresh_token:String(secret.refresh_token||""),scope:"offline_access User.Read Files.Read"}),redirect:"error",signal:AbortSignal.timeout(20000)});
  const data=await response.json();
  if(!response.ok||!data.access_token)throw new Error("Microsoft no pudo renovar el acceso. Desconecta y vuelve a autorizar OneDrive.");
  secret.access_token=data.access_token;secret.refresh_token=data.refresh_token||secret.refresh_token;secret.expires_at=Date.now()+Number(data.expires_in||3600)*1000;
  const ciphertext=await encryptSecret(secret);
  const {error}=await db.from("integration_credentials").update({secret_ciphertext:ciphertext,key_version:1,updated_at:new Date().toISOString()}).eq("organization_id",orgId).eq("connection_id",connectionId);
  if(error)throw error;
  return String(secret.access_token);
}
async function graphRequest(url:string,token:string) {
  const response=await fetch(url,{headers:{Authorization:"Bearer "+token,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(20000)});
  const body=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error("Microsoft Graph devolvió HTTP "+response.status+". Comprueba que el libro siga compartido y que Files.Read.All esté autorizado.");
  return body;
}
async function microsoftOneDriveSync(db:any,orgId:string,userId:string|null,connectionId:string) {
  const {row,secret}=await loadCredential(db,orgId,connectionId);
  if(row.provider!=="microsoft_onedrive"||row.status!=="connected")throw new Error("La conexión seleccionada no es OneDrive activa.");
  const token=await microsoftGraphToken(secret,db,orgId,connectionId);
  const itemBase=secret.drive_id?"https://graph.microsoft.com/v1.0/drives/"+encodeURIComponent(secret.drive_id)+"/items/"+encodeURIComponent(secret.drive_item_id):"https://graph.microsoft.com/v1.0/me/drive/items/"+encodeURIComponent(secret.drive_item_id);
  const fileResponse=await fetch(itemBase+"/content",{headers:{Authorization:"Bearer "+token},redirect:"follow",signal:AbortSignal.timeout(30000)});
  if(!fileResponse.ok)throw new Error("Microsoft Graph no pudo descargar el libro Excel (HTTP "+fileResponse.status+"). Comprueba que sigue disponible.");
  const contentLength=Number(fileResponse.headers.get("content-length")||0);
  if(contentLength>15*1024*1024)throw new Error("El libro supera el límite seguro de 15 MB.");
  const fileBytes=new Uint8Array(await fileResponse.arrayBuffer());
  if(fileBytes.length>15*1024*1024)throw new Error("El libro supera el límite seguro de 15 MB.");
  let workbook:any;
  try { workbook=XLSX.read(fileBytes,{type:"array",cellDates:false}); } catch { throw new Error("No se pudo interpretar el archivo Excel. Comprueba que no esté protegido por contraseña y que sea .xlsx o .xlsm."); }
  const sheetName=String(secret.worksheet_name||workbook.SheetNames[0]||"");
  const worksheet=workbook.Sheets[sheetName];
  if(!worksheet)throw new Error("No existe la hoja Excel configurada: "+sheetName);
  const range=String(secret.range||"A1:Z2001");
  if(!/^[A-Za-z0-9_ !:$.'-]{1,120}$/.test(range))throw new Error("El rango de Excel contiene caracteres no permitidos.");
  let values:any[];
  try { values=XLSX.utils.sheet_to_json(worksheet,{header:1,raw:true,defval:"",blankrows:false,range:XLSX.utils.decode_range(range)}) as any[]; }
  catch { throw new Error("El rango de Excel no es válido."); }
  if(values.length<2)throw new Error("La hoja Excel no contiene filas debajo de la cabecera.");
  if(values.length>2001)throw new Error("El rango supera 2.000 filas de datos. Reduce el rango antes de sincronizar.");
  const norm=(v:any)=>text(v).normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,"");
  const headers=(values[0]||[]).map(norm),index=(...keys:string[])=>headers.findIndex((h:string)=>keys.includes(h));
  const skuCol=index("sku","referencia","codigo","product_sku"),nameCol=index("nombre","name","producto","product"),stockCol=index("stock","existencias","cantidad","quantity"),priceCol=index("precio","price"),categoryCol=index("categoria","category"),dailyCol=index("demanda_diaria","daily_demand","ventas_diarias"),leadCol=index("plazo","lead_time","lead_time_days");
  if(skuCol<0||nameCol<0||stockCol<0)throw new Error("La hoja Excel debe incluir las columnas SKU, Nombre y Stock.");
  const {data:snapshot,error}=await db.from("workspace_snapshots").select("payload,version").eq("organization_id",orgId).maybeSingle();
  if(error)throw error;if(!snapshot?.payload)throw new Error("Sube primero una copia cloud de tu espacio de trabajo.");
  const payload=snapshot.payload,products=Array.isArray(payload.products)?payload.products:[],bySku=new Map<string,any>(products.map((p:any)=>[text(p.sku).toLowerCase(),p]));
  const number=(v:any)=>{const n=Number(String(v??"").replace(",","."));return Number.isFinite(n)?n:null;};
  let created=0,updated=0;
  for(const valuesRow of values.slice(1,2001)){
    const sku=text(valuesRow[skuCol]);if(!sku)continue;const key=sku.toLowerCase();let product=bySku.get(key);
    if(!product){product={id:"onedrive-"+btoa(unescape(encodeURIComponent(sku))).replace(/=+$/g,""),sku,name:text(valuesRow[nameCol])||sku,stock:0,cost:0,price:0,daily:0,lead:0,incoming:0,buffer:0,sold7:[],externalSource:"microsoft_onedrive"};products.push(product);bySku.set(key,product);created++;}else updated++;
    product.name=text(valuesRow[nameCol])||product.name;const stock=number(valuesRow[stockCol]);if(stock!==null)product.stock=Math.max(0,stock);
    if(priceCol>=0){const price=number(valuesRow[priceCol]);if(price!==null)product.price=price;}
    if(categoryCol>=0&&text(valuesRow[categoryCol]))product.category=text(valuesRow[categoryCol]);
    if(dailyCol>=0){const daily=number(valuesRow[dailyCol]);if(daily!==null)product.daily=Math.max(0,daily);}
    if(leadCol>=0){const lead=number(valuesRow[leadCol]);if(lead!==null)product.lead=Math.max(0,lead);}
    product.externalSource="microsoft_onedrive";
  }
  payload.products=products;const nextVersion=Number(snapshot.version||0)+1;
  const {data:saved,error:saveError}=await db.from("workspace_snapshots").update({payload,version:nextVersion,updated_by:userId,updated_at:new Date().toISOString()}).eq("organization_id",orgId).eq("version",snapshot.version).select("version").maybeSingle();
  if(saveError)throw saveError;if(!saved)throw new Error("La copia cloud cambió durante la sincronización. Vuelve a intentarlo.");
  const now=new Date().toISOString();await db.from("integration_connections").update({last_synced_at:now,last_error:null,updated_at:now}).eq("organization_id",orgId).eq("id",connectionId);
  await db.from("activity_events").insert({organization_id:orgId,actor_id:userId,event_type:"integration_sync_completed",entity_type:"integration_connection",entity_id:connectionId,summary:"Excel Online sincronizado: "+(created+updated)+" productos",metadata:{provider:"microsoft_onedrive",created,updated,snapshot_version:nextVersion,worksheet:sheetName}});
  return {created,updated,rows:Math.min(values.length-1,2000),worksheet:worksheet.name,snapshot_version:nextVersion,note:"Importación unidireccional de solo lectura; STOCKPULSE no modifica el libro original."};
}

function validTeamsWebhook(raw: string): URL {
  const url = new URL(raw);
  if (url.protocol !== "https:" || !(url.hostname === "webhook.office.com" || url.hostname.endsWith(".webhook.office.com") || url.hostname === "logic.azure.com" || url.hostname.endsWith(".logic.azure.com")) || url.username || url.password)
    throw new Error("Introduce una URL HTTPS válida de webhook de Microsoft Teams/Workflows.");
  return url;
}
async function teamsConnect(input: any, db: any, orgId: string) {
  const webhook = validTeamsWebhook(text(input.webhook_url));
  const row = await saveConnection(db, orgId, "microsoft_teams", text(input.display_name) || "Microsoft Teams", { webhook_url: webhook.toString() }, ["incoming-webhook"]);
  return { connection: row };
}
async function teamsTest(db: any, orgId: string, connectionId: string) {
  const { row, secret } = await loadCredential(db, orgId, connectionId);
  if (row.provider !== "microsoft_teams") throw new Error("Esta conexión no es Microsoft Teams.");
  const webhook = validTeamsWebhook(secret.webhook_url);
  const response = await fetch(webhook, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: "STOCKPULSE: conexión verificada. Las alertas operativas están listas." }),
    redirect: "error", signal: AbortSignal.timeout(12000) });
  const result = await response.text();
  if (!response.ok) throw new Error("Teams no aceptó el mensaje de prueba (HTTP " + response.status + "): " + result.slice(0, 120));
  return { message: "Mensaje de prueba enviado a Microsoft Teams." };
}

async function wooSync(db: any, orgId: string, userId: string | null, connectionId: string) {
  const { row, secret } = await loadCredential(db, orgId, connectionId);
  if (row.provider !== "woocommerce" || row.status !== "connected") throw new Error("La conexión seleccionada no es una tienda WooCommerce activa.");
  const url = validStoreUrl(secret.store_url);
  await assertPublicDns(url.hostname);
  const [remoteProducts, remoteOrders] = await Promise.all([
    fetchWooPages(url, secret.consumer_key, secret.consumer_secret, "products"),
    fetchWooPages(url, secret.consumer_key, secret.consumer_secret, "orders"),
  ]);
  const { data: snapshot, error: snapshotError } = await db.from("workspace_snapshots")
    .select("payload,version").eq("organization_id", orgId).maybeSingle();
  if (snapshotError) throw snapshotError;
  if (!snapshot?.payload) throw new Error("Sube primero una copia cloud de tu espacio de trabajo.");
  const payload = snapshot.payload;
  const products = Array.isArray(payload.products) ? payload.products : [];
  const salesHistory = Array.isArray(payload.salesHistory) ? payload.salesHistory : [];
  const bySku = new Map<string, any>(products.map((p: any) => [text(p.sku).toLowerCase(), p]));
  const importedSku = new Map<number, string>();
  let productCount = 0, stockCount = 0;
  for (const remote of remoteProducts) {
    const sku = text(remote.sku) || "WC-" + remote.id;
    const key = sku.toLowerCase();
    let local = bySku.get(key);
    if (!local) {
      local = { id: "woocommerce-" + remote.id, sku, name: text(remote.name) || sku,
        category: (remote.categories || []).map((c: any) => c.name).filter(Boolean).join(" / "),
        stock: remote.manage_stock && remote.stock_quantity !== null ? Math.max(0, Number(remote.stock_quantity) || 0) : 0,
        cost: 0, price: Number(remote.price) || 0, daily: 0, lead: 0, supplier: "",
        incoming: 0, buffer: 0, sold7: [], externalSource: "woocommerce", externalId: String(remote.id) };
      products.push(local); bySku.set(key, local); if (remote.manage_stock && remote.stock_quantity !== null) stockCount++;
    } else {
      local.name = text(remote.name) || local.name;
      if (remote.manage_stock && remote.stock_quantity !== null) {
        local.stock = Math.max(0, Number(remote.stock_quantity) || 0); stockCount++;
      }
      if (Number(remote.price) > 0) local.price = Number(remote.price);
      local.externalSource = "woocommerce"; local.externalId = String(remote.id);
    }
    importedSku.set(Number(remote.id), sku); productCount++;
  }
  const integrationPrefix = "woocommerce:";
  const retainedSales = salesHistory.filter((sale: any) => !text(sale.sourceRef).startsWith(integrationPrefix));
  const importedSales: any[] = [];
  const last30 = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const demand = new Map<string, number>();
  for (const order of remoteOrders) {
    if (!["processing", "completed"].includes(text(order.status))) continue;
    const date = asDate(order.date_created);
    if (!date) continue;
    for (const line of order.line_items || []) {
      const sku = text(line.sku) || importedSku.get(Number(line.product_id)) || "";
      const quantity = Math.max(0, Number(line.quantity) || 0);
      if (!sku || !quantity) continue;
      importedSales.push({ sku, date, quantity, sourceRef: integrationPrefix + order.id + ":" + line.id, source: "woocommerce" });
      if (date >= last30) demand.set(sku, (demand.get(sku) || 0) + quantity);
    }
  }
  payload.products = products;
  payload.salesHistory = [...retainedSales, ...importedSales];
  for (const [sku, total] of demand) {
    const product = bySku.get(sku.toLowerCase());
    if (product) product.daily = Math.round((total / 30) * 100) / 100;
  }
  const nextVersion = Number(snapshot.version || 0) + 1;
  const { data: updated, error: updateError } = await db.from("workspace_snapshots").update({
    payload, version: nextVersion, updated_by: userId, updated_at: new Date().toISOString(),
  }).eq("organization_id", orgId).eq("version", snapshot.version).select("version").maybeSingle();
  if (updateError) throw updateError;
  if (!updated) throw new Error("La copia cloud ha cambiado durante la sincronización. Vuelve a intentarlo para no sobrescribir cambios.");
  const syncedAt = new Date().toISOString();
  const { error: metaError } = await db.from("integration_connections").update({
    last_synced_at: syncedAt, last_error: null, updated_at: syncedAt,
  }).eq("organization_id", orgId).eq("id", connectionId);
  if (metaError) throw metaError;
  const { error: eventError } = await db.from("activity_events").insert({
    organization_id: orgId, actor_id: userId, event_type: "integration_sync_completed",
    entity_type: "integration_connection", entity_id: connectionId,
    summary: "WooCommerce sincronizado: " + productCount + " productos y " + importedSales.length + " líneas de venta",
    metadata: { provider: "woocommerce", products: productCount, sales_lines: importedSales.length, stock_values_updated: stockCount, snapshot_version: nextVersion },
  });
  if (eventError) console.error("Integration audit event failed", eventError);
  return { products: productCount, sales_lines: importedSales.length, stock_values_updated: stockCount, snapshot_version: nextVersion };
}

async function scheduledIntegrationSync(db: any) {
  const { data: connections, error } = await db.from("integration_connections")
    .select("id,organization_id,provider,display_name").eq("status","connected")
    .in("provider",["woocommerce","shopify","google_sheets","microsoft_onedrive"]).order("created_at",{ascending:true});
  if (error) throw error;
  const results:any[]=[];
  for (const connection of connections || []) {
    try {
      let result:any;
      if (connection.provider === "woocommerce") result = await wooSync(db,connection.organization_id,null,connection.id);
      else if (connection.provider === "shopify") result = await shopifySync(db,connection.organization_id,null,connection.id);
      else if (connection.provider === "google_sheets") result = await googleSheetsSync(db,connection.organization_id,null,connection.id);
      else if (connection.provider === "microsoft_onedrive") result = await microsoftOneDriveSync(db,connection.organization_id,null,connection.id);
      results.push({connection_id:connection.id,provider:connection.provider,status:"synced",result});
    } catch (error) {
      const message=safeError(error);
      await db.from("integration_connections").update({last_error:message,updated_at:new Date().toISOString()}).eq("organization_id",connection.organization_id).eq("id",connection.id);
      results.push({connection_id:connection.id,provider:connection.provider,status:"failed",message});
    }
  }
  return {processed:results.length,synced:results.filter(x=>x.status==="synced").length,failed:results.filter(x=>x.status==="failed").length,results};
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  let db: any = null, orgId = "", connectionId = "", memberAuthorized = false;
  try {
    const url = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anon || !service) throw new Error("Supabase server credentials are not configured.");
    const cronSecret = Deno.env.get("AUTOMATION_CRON_SECRET");
    if (cronSecret && req.headers.get("x-cron-secret") === cronSecret) {
      db = createClient(url, service);
      return json({ ok: true, scheduled: true, ...(await scheduledIntegrationSync(db)) });
    }
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) throw new Error("Authentication required");
    const auth = createClient(url, anon, { global: { headers: { Authorization: "Bearer " + token } } });
    const { data: { user }, error: authError } = await auth.auth.getUser();
    if (authError || !user) throw new Error("Invalid session");
    db = createClient(url, service);
    const input = await req.json();
    orgId = text(input.organization_id);
    connectionId = text(input.connection_id);
    const action = text(input.action);
    if (!orgId) throw new Error("Organization is required.");
    const { data: member, error: memberError } = await db.from("organization_members")
      .select("role").eq("organization_id", orgId).eq("user_id", user.id).maybeSingle();
    if (memberError) throw memberError;
    if (!member) throw new Error("You are not a member of this organization.");
    const adminOnly = ["connect_woocommerce", "connect_slack", "connect_shopify", "connect_teams", "connect_google_sheets", "disconnect", "test_slack", "test_teams"];
    if (adminOnly.includes(action) && !["owner", "admin"].includes(member.role))
      throw new Error("Only an owner or admin can configure integrations.");
    if (!["owner", "admin", "manager", "operator"].includes(member.role))
      throw new Error("Insufficient organization permissions.");
    memberAuthorized = true;
    if (action === "connect_woocommerce") return json({ ok: true, ...(await wooConnect(input, db, orgId)) });
    if (action === "connect_slack") return json({ ok: true, ...(await slackConnect(input, db, orgId)) });
    if (action === "connect_shopify") return json({ ok: true, ...(await shopifyConnect(input, db, orgId)) });
    if (action === "connect_teams") return json({ ok: true, ...(await teamsConnect(input, db, orgId)) });
    if (action === "connect_google_sheets") return json({ ok: true, ...(await googleSheetsConnect(input, db, orgId)) });
    if (action === "list") {
      const { data, error } = await db.from("integration_connections")
        .select("id,provider,display_name,status,granted_scopes,last_synced_at,last_error,updated_at")
        .eq("organization_id", orgId).order("created_at", { ascending: false });
      if (error) throw error;
      return json({ ok: true, connections: data || [] });
    }
    if (action === "sync_microsoft_onedrive") {
      if (!connectionId) throw new Error("Connection is required.");
      return json({ ok: true, result: await microsoftOneDriveSync(db, orgId, user.id, connectionId) });
    }
    if (action === "sync_google_sheets") {
      if (!connectionId) throw new Error("Connection is required.");
      return json({ ok: true, result: await googleSheetsSync(db, orgId, user.id, connectionId) });
    }
    if (action === "sync_shopify") {
      if (!connectionId) throw new Error("Connection is required.");
      return json({ ok: true, result: await shopifySync(db, orgId, user.id, connectionId) });
    }
    if (action === "sync_woocommerce") {
      if (!connectionId) throw new Error("Connection is required.");
      return json({ ok: true, result: await wooSync(db, orgId, user.id, connectionId) });
    }
    if (action === "test_teams") {
      if (!connectionId) throw new Error("Connection is required.");
      return json({ ok: true, ...(await teamsTest(db, orgId, connectionId)) });
    }
    if (action === "test_slack") {
      if (!connectionId) throw new Error("Connection is required.");
      const { row, secret } = await loadCredential(db, orgId, connectionId);
      if (row.provider !== "slack") throw new Error("This is not a Slack connection.");
      const response = await fetch(secret.webhook_url, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "STOCKPULSE: conexión verificada. Las alertas operativas se enviarán a este canal." }),
        redirect: "error", signal: AbortSignal.timeout(12000),
      });
      const result = await response.text();
      if (!response.ok || result !== "ok") throw new Error("Slack no aceptó el mensaje de prueba: HTTP " + response.status);
      return json({ ok: true, message: "Mensaje de prueba enviado a Slack." });
    }
    if (action === "disconnect") {
      if (!connectionId) throw new Error("Connection is required.");
      const { error } = await db.from("integration_connections").delete()
        .eq("organization_id", orgId).eq("id", connectionId);
      if (error) throw error;
      return json({ ok: true, disconnected: true });
    }
    throw new Error("Unsupported integration action.");
  } catch (error) {
    const message = safeError(error);
    if (db && memberAuthorized && orgId && connectionId) {
      await db.from("integration_connections").update({ last_error: message, updated_at: new Date().toISOString() })
        .eq("organization_id", orgId).eq("id", connectionId);
    }
    console.error("STOCKPULSE integration-hub:", message);
    return json({ error: message }, 400);
  }
});
