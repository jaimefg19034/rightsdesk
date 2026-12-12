import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync("supabase/migrations/202612080008_plan_feature_entitlements.sql", "utf8");
const hardening = readFileSync("supabase/migrations/202612080007_security_definer_search_path_hardening.sql", "utf8") + migration;
const workflow = readFileSync(".github/workflows/stockpulse-quality.yml", "utf8");
const html = readFileSync("prototype/stockpulse/index.html", "utf8");
const app = readFileSync("prototype/stockpulse/saas.js", "utf8");

for (const column of ["max_warehouses", "demand_intelligence_enabled", "advanced_integrations_enabled", "multi_company_enabled"]) {
  assert.ok(migration.includes(column), `missing plan entitlement ${column}`);
}
for (const feature of ["basic_automations", "demand_intelligence", "multi_warehouse", "advanced_integrations", "multi_company"]) {
  assert.ok(migration.includes(`'${feature}'`), `missing feature response ${feature}`);
}
assert.match(migration, /when 'trial' then 1 when 'starter' then 1 when 'growth' then 5 when 'scale' then 50/i);
assert.match(migration, /demand_intelligence_enabled = plan_key in \('growth','scale'\)/i);
assert.match(migration, /advanced_integrations_enabled = plan_key = 'scale'/i);
assert.ok(!migration.includes("implemented.\\n  multi_company_enabled"), "migration must not contain a literal escaped newline");
assert.ok(!migration.includes("implemented.\\n  multi_company_enabled"), "migration must not contain a literal escaped newline");
assert.match(migration, /multi_company_enabled = false/i, "multi-company stays disabled until cross-organization ownership and billing exist");
assert.match(migration, /create or replace function public\.get_organization_entitlements\(_organization_id uuid\)/i);
assert.match(migration, /if not public\.is_org_member\(_organization_id\)/i);
assert.match(migration, /create or replace function public\.enforce_plan_feature_limits\(\)/i);
assert.match(migration, /before insert or update of organization_id on public\.warehouses/i);
assert.match(migration, /before insert or update of organization_id on public\.sales_history/i);
assert.match(migration, /before insert or update on public\.integration_connections/i);
assert.match(migration, /perform 1 from public\.organizations where id = v_org_id for update/i, "warehouse cap checks must serialize per organization");
assert.match(migration, /Warehouse limit reached/i);
assert.match(migration, /Demand intelligence is not included/i);
assert.match(migration, /Advanced integrations are not included/i);
assert.match(migration, /Existing records are preserved after a downgrade/i);
assert.match(hardening, /alter function public\.get_organization_entitlements\(uuid\)[\s\S]*?set search_path = pg_catalog, public, auth, pg_temp;/i);
assert.match(hardening, /alter function public\.enforce_plan_feature_limits\(\)[\s\S]*?set search_path = pg_catalog, public, auth, pg_temp;/i);
assert.match(workflow, /test_plan_feature_entitlements\.mjs/);
assert.match(html, /id="saasFeatureEntitlements"/);
assert.match(html, /multiempresa aún no disponible/i);
assert.match(app, /async function refreshPlanEntitlements\(\)/);
assert.match(app, /client\.rpc\("get_organization_entitlements"/);
assert.match(app, /await refreshPlanEntitlements\(\)/);
assert.match(app, /Permiso para conexiones avanzadas/);
assert.match(app, /el permiso no significa que un conector externo ya esté desplegado/i);
console.log("Plan feature entitlement regression checks passed.");
