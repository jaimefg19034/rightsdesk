import assert from "node:assert/strict";
import { evaluateAutomationUsageReservation } from "../supabase/functions/_shared/automation-entitlements.mjs";

const valid = evaluateAutomationUsageReservation({
  ok: true, already_reserved: false, plan_key: "growth",
  runs_used: 12, runs_limit: 1500, tasks_used: 80, tasks_limit: 10000,
  max_tasks_per_run: 500, period_start: "2026-12-01", period_end: "2027-01-01"
});
assert.equal(valid.allowed, true);
assert.equal(valid.code, "reserved");
assert.equal(valid.usage.planKey, "growth");
assert.equal(valid.usage.tasksUsed, 80);

const duplicate = evaluateAutomationUsageReservation({ ok: true, already_reserved: true, runs_used: 12, tasks_used: 80 });
assert.equal(duplicate.allowed, true);
assert.equal(duplicate.code, "already_reserved");

for (const invalid of [null, {}, { ok: false }, { ok: true, already_reserved: false, runs_used: 2 }]) {
  assert.equal(evaluateAutomationUsageReservation(invalid).allowed, false);
}
assert.match(evaluateAutomationUsageReservation(null).reason, /database/i);
console.log("Automation entitlement response tests passed");
