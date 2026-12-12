import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync("supabase/migrations/202612080009_command_center_summary.sql", "utf8");
const hardening = readFileSync("supabase/migrations/202612080009_command_center_summary.sql", "utf8");
const html = readFileSync("prototype/stockpulse/index.html", "utf8");
const app = readFileSync("prototype/stockpulse/saas.js", "utf8");
const workflow = readFileSync(".github/workflows/stockpulse-quality.yml", "utf8");

assert.match(migration,/create or replace function public\.get_organization_command_center\(_organization_id uuid\)/i);
assert.match(migration,/if not public\.is_org_member\(_organization_id\)/i);
assert.match(migration,/grant execute on function public\.get_organization_command_center\(uuid\) to authenticated/i);
assert.match(migration,/alter function public\.get_organization_command_center\(uuid\)[\s\S]*?set search_path = pg_catalog, public, auth, pg_temp/i);
for(const field of ["active_products","stockout_products","low_stock_products","open_orders","overdue_orders","open_tasks","high_priority_tasks","runs_30d","success_rate_30d","ambiguous_executions","recent_activity"]) assert.ok(migration.includes(field),`missing dashboard field ${field}`);
assert.match(migration,/started_at >= now\(\) - interval '30 days'/i);
assert.match(migration,/status in \('succeeded','partial','failed'\)/i,"success-rate denominator must include only finished runs");
assert.match(migration,/limit 8/i);
assert.match(html,/id="saasCommandCenter"/);
assert.match(app,/async function refreshCommandCenter\(\)/);
assert.match(app,/client\.rpc\("get_organization_command_center"/);
assert.match(app,/await refreshCommandCenter\(\)/);
assert.match(app,/await refreshCommandCenter\(\);note\("saasSyncNote"/);
assert.match(app,/then\(refreshCommandCenter\)/);
assert.match(app,/saasCommandRefresh/);
assert.match(workflow,/test_command_center_summary\.mjs/);
console.log("Command center summary regression checks passed.");
