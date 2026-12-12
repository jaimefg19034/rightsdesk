import assert from "node:assert/strict";
import { evaluateExecutionReconciliation } from "../supabase/functions/_shared/automation-reconciliation.mjs";

const evidence = "Checked provider dashboard and verified the final delivery record.";
const sent = evaluateExecutionReconciliation({
  currentStatus: "unknown",
  outcome: "confirmed_sent",
  evidence,
  providerReference: "resend-message-123"
});
assert.equal(sent.allowed, true);
assert.equal(sent.executionStatus, "succeeded");
assert.equal(sent.taskStatus, "completed");
assert.equal(sent.mayDispatchProvider, false);

const notSent = evaluateExecutionReconciliation({
  currentStatus: "claimed",
  outcome: "confirmed_not_sent",
  evidence
});
assert.equal(notSent.allowed, true);
assert.equal(notSent.executionStatus, "failed");
assert.equal(notSent.taskStatus, "failed");
assert.equal(notSent.mayDispatchProvider, false);

for (const status of ["pending", "succeeded", "failed"]) {
  assert.equal(evaluateExecutionReconciliation({currentStatus:status,outcome:"confirmed_sent",evidence,providerReference:"ref"}).allowed, false);
}
assert.equal(evaluateExecutionReconciliation({currentStatus:"unknown",outcome:"maybe_sent",evidence,providerReference:"ref"}).allowed, false);
assert.equal(evaluateExecutionReconciliation({currentStatus:"unknown",outcome:"confirmed_sent",evidence}).allowed, false);
assert.equal(evaluateExecutionReconciliation({currentStatus:"unknown",outcome:"confirmed_not_sent",evidence:"too short"}).allowed, false);
assert.equal(evaluateExecutionReconciliation({currentStatus:"unknown",outcome:"confirmed_not_sent",evidence,providerReference:"x".repeat(256)}).allowed, false);
console.log("Automation execution reconciliation regression tests passed.");
