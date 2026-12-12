import assert from "node:assert/strict";
import { prepareAutomationExecution, evaluateExecutionReplay } from "../supabase/functions/_shared/automation-execution.mjs";

const base = {
  actionType: "send_supplier_email",
  taskType: "late_order_followup",
  role: "operator",
  taskStatus: "approved",
  hasApprovedDecision: true,
  idempotencyKey: "task-123:send_supplier_email:v1",
  requestHash: "a".repeat(64),
  payload: {recipient:"supplier@example.com",subject:"Order update",text:"Please confirm the expected delivery date."}
};
const plan = prepareAutomationExecution(base);
assert.equal(plan.allowed, true);
assert.equal(plan.mode, "execute");
assert.equal(plan.action.version, 1);
assert.equal(plan.payload.recipient, "supplier@example.com");
assert.equal(prepareAutomationExecution({...base, dryRun:true}).code, "dry_run_unsupported");
assert.equal(prepareAutomationExecution({...base, idempotencyKey:""}).code, "idempotency_key_required");
assert.equal(prepareAutomationExecution({...base, requestHash:"bad"}).code, "request_hash_required");
assert.equal(prepareAutomationExecution({...base, payload:{...base.payload,recipient:"invalid"}}).code, "invalid_recipient");
assert.equal(prepareAutomationExecution({...base, payload:{...base.payload,subject:"x"}}).code, "invalid_subject");
assert.equal(prepareAutomationExecution({...base, payload:{...base.payload,text:"short"}}).code, "invalid_body");
assert.equal(prepareAutomationExecution({...base, role:"viewer"}).code, "role_not_allowed");
assert.equal(prepareAutomationExecution({...base, hasApprovedDecision:false}).code, "approval_record_missing");
assert.equal(prepareAutomationExecution({...base, actionType:"unknown_action"}).code, "unknown_action");
assert.equal(evaluateExecutionReplay({actionType:"send_supplier_email"}).allowed, true);
for (const status of ["claimed","succeeded","failed","unknown"]) {
  assert.equal(evaluateExecutionReplay({actionType:"send_supplier_email",existingStatus:status}).allowed, false);
}
assert.equal(evaluateExecutionReplay({actionType:"unknown_action"}).code, "unknown_action");
console.log("Central automation execution engine regression tests passed.");
