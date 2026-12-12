import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  "supabase/migrations/202612080007_security_definer_search_path_hardening.sql",
  "utf8",
) + readFileSync(
  "supabase/migrations/202612080008_plan_feature_entitlements.sql",
  "utf8",
) + readFileSync(
  "supabase/migrations/202612080009_command_center_summary.sql",
  "utf8",
) + readFileSync(
  "supabase/migrations/202612080010_member_permissions.sql",
  "utf8",
) + readFileSync(
  "supabase/migrations/202612080011_member_permission_rpc_enforcement.sql",
  "utf8",
) + readFileSync(
  "supabase/migrations/202612080013_reharden_replaced_privileged_rpcs.sql",
  "utf8",
) + readFileSync(
  "supabase/migrations/202612080016_member_permission_audit_reader.sql",
  "utf8",
);
const sourceFiles = [
  "supabase/migrations/202612070001_stockpulse_saas_core.sql",
  "supabase/migrations/202612070002_cloud_workspace_and_members.sql",
  "supabase/migrations/202612070003_snapshot_concurrency_control.sql",
  "supabase/migrations/202612070004_organization_business_profiles.sql",
  "supabase/migrations/202612080001_automation_approval_and_execution_ledger.sql",
  "supabase/migrations/202612080002_atomic_automation_execution_claim.sql",
  "supabase/migrations/202612080003_automation_execution_reconciliation.sql",
  "supabase/migrations/202612080004_server_authoritative_automation_entitlements.sql",
  "supabase/migrations/202612080005_automation_usage_summary_rpc.sql",
  "supabase/migrations/202612080006_organization_seat_entitlements.sql",
  "supabase/migrations/202612080008_plan_feature_entitlements.sql",
  "supabase/migrations/202612080009_command_center_summary.sql",
  "supabase/migrations/202612080010_member_permissions.sql",
  "supabase/migrations/202612080011_member_permission_rpc_enforcement.sql",
  "supabase/migrations/202612080012_analytics_permission_defaults.sql",
  "supabase/migrations/202612080016_member_permission_audit_reader.sql",
];

assert.match(
  migration,
  /revoke\s+create\s+on\s+schema\s+public\s+from\s+public\s*,\s*anon\s*,\s*authenticated\s*;/i,
  "client roles and PUBLIC must not be able to create shadow objects in public",
);

const privilegedFunctions = new Map();
for (const path of sourceFiles) {
  const sql = readFileSync(path, "utf8");
  const declarations = [...sql.matchAll(/create\s+(?:or\s+replace\s+)?function\s+public\.([a-z0-9_]+)\s*\(([\s\S]*?)\)\s*returns[\s\S]*?\$\$;/gi)];
  for (const match of declarations) {
    if (!/security\s+definer/i.test(match[0])) continue;
    const argumentTypes = match[2].trim().split(",").filter(Boolean).map((argument) => {
      const tokens = argument.trim().split(/\s+/);
      return tokens[1];
    });
    const identity = `${match[1]}(${argumentTypes.join(",")})`;
    // The historical two-argument onboarding overload is replaced by the
    // business-profile three-argument function and is not present in the live schema.
    if (identity === "create_organization(text,text)") continue;
    privilegedFunctions.set(identity, { name: match[1], argumentTypes });
  }
}
assert.equal(
  privilegedFunctions.size,
  26,
  "expected all 26 active SECURITY DEFINER function signatures after onboarding overload replacement",
);

for (const [identity, { name, argumentTypes }] of privilegedFunctions) {
  const signature = argumentTypes.map((type) => type.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s*,\\s*");
  const statement = new RegExp(
    `alter\\s+function\\s+public\\.${name}\\s*\\(\\s*${signature}\\s*\\)\\s+set\\s+search_path\\s*=\\s*pg_catalog\\s*,\\s*public\\s*,\\s*auth\\s*,\\s*pg_temp\\s*;`,
    "i",
  );
  assert.match(migration, statement, `missing hardened search_path for public.${identity}`);
}
console.log("All 26 active SECURITY DEFINER function signatures are hardened.");
