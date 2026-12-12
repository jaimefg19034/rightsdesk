import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = path => readFileSync(path, "utf8");
const config = read("supabase/config.toml");
const deployment = read("docs/STOCKPULSE_SUPABASE_DEPLOYMENT.md");
const readme = read("README.md");
const workflow = read(".github/workflows/stockpulse-quality.yml");
const securityBaseline = read("supabase/tests/security_baseline.sql");
const migrations = readdirSync("supabase/migrations").filter(name => name.endsWith(".sql")).sort();

const functionContracts = {
  "invite-member": ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "APP_BASE_URL"],
  "create-checkout-session": ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "APP_BASE_URL", "STRIPE_SECRET_KEY", "STRIPE_PRICE_STARTER", "STRIPE_PRICE_GROWTH", "STRIPE_PRICE_SCALE"],
  "create-portal-session": ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "APP_BASE_URL", "STRIPE_SECRET_KEY"],
  "stripe-webhook": ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"],
  "run-automations": ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "APP_BASE_URL", "AUTOMATION_CRON_SECRET"],
  "send-supplier-email": ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "APP_BASE_URL", "RESEND_API_KEY", "FROM_EMAIL"],
};

for (const [slug, requiredSecrets] of Object.entries(functionContracts)) {
  const source = read(`supabase/functions/${slug}/index.ts`);
  for (const secret of requiredSecrets) {
    assert.ok(source.includes(`Deno.env.get("${secret}")`), `${slug} must read ${secret}`);
    assert.ok(deployment.includes(`\`${secret}\``), `deployment runbook must document ${secret}`);
  }
  assert.ok(config.includes(`[functions.${slug}]`), `missing Supabase function config for ${slug}`);
}

assert.match(config, /\[functions\.stripe-webhook\]\s*verify_jwt\s*=\s*false/);
assert.match(config, /\[functions\.run-automations\]\s*verify_jwt\s*=\s*false/);
assert.match(config, /\[functions\.invite-member\]\s*verify_jwt\s*=\s*true/);
assert.match(config, /\[functions\.send-supplier-email\]\s*verify_jwt\s*=\s*true/);
assert.match(read("supabase/functions/stripe-webhook/index.ts"), /constructEventAsync/);
const scheduler = read("supabase/functions/run-automations/index.ts");
assert.match(scheduler, /AUTOMATION_CRON_SECRET/);
assert.match(scheduler, /auth\.getUser\(\)/);
assert.match(scheduler, /has_org_permission_for_user/);
assert.match(read("supabase/schedules/stockpulse-daily-automation.sql"), /stockpulse_automation_cron_secret/);

const browserClient = read("prototype/stockpulse/saas.js");
assert.doesNotMatch(browserClient, /SUPABASE_SERVICE_ROLE_KEY|service_role/i, "service-role credentials must never reach browser code");
assert.equal(migrations.length, 21, "the connected project and repository baseline currently contain 21 migrations");
assert.match(deployment, /27 public tables, all with RLS enabled/i);
assert.match(deployment, /26 active SECURITY DEFINER functions/i);
assert.match(securityBaseline, /select plan\(14\)/);
assert.match(securityBaseline, /has_function_privilege\('anon'/);
assert.match(securityBaseline, /has_function_privilege\('authenticated'/);
assert.match(securityBaseline, /RLS is enabled on every public base table/);
assert.match(securityBaseline, /Six internal control-plane tables/);
assert.match(deployment, /authenticated[^\n]*21 application tables/i);
assert.match(deployment, /six internal[^\n]*no direct browser grants/i);
assert.ok(deployment.includes("`anon` has no grants"), "anon must not receive public-table grants");
for (const migration of migrations) {
  assert.ok(deployment.includes(migration), `deployment runbook must list migration ${migration}`);
}
assert.match(readme, /Supabase project is provisioned and active/i);
assert.match(readme, /21 migrations/i);
assert.match(readme, /Edge Functions[^.]*not deployed/i);
assert.ok(deployment.includes("--remote=<project-ref>"), "Edge Function deploy commands must target an explicit project ref");
assert.ok(deployment.includes("CLI v3"), "deployment runbook must document CLI v3 target semantics");
assert.ok(workflow.includes("node scripts/test_edge_function_deployment.mjs"), "deployment contract test must run in CI");

console.log(`Edge Function deployment contract passed: ${Object.keys(functionContracts).length} functions, ${migrations.length} migrations, secrets/config and browser-key boundaries.`);
