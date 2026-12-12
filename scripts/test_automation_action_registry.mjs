import assert from "node:assert/strict";
import {
  evaluateAutomationAction,
  getAutomationAction,
  listAutomationActions
} from "../supabase/functions/_shared/automation-actions.mjs";

assert.equal(getAutomationAction("send_supplier_email").version, 1);
assert.equal(getAutomationAction("delete_company_data"), null);
assert.equal(listAutomationActions().length, 1);

const valid = {
  actionType: "send_supplier_email",
  taskType: "late_order_followup",
  role: "operator",
  taskStatus: "approved",
  hasApprovedDecision: true
};
assert.equal(evaluateAutomationAction(valid).allowed, true);
assert.equal(evaluateAutomationAction({...valid, role: "viewer"}).code, "role_not_allowed");
assert.equal(evaluateAutomationAction({...valid, taskStatus: "pending"}).code, "approval_required");
assert.equal(evaluateAutomationAction({...valid, hasApprovedDecision: false}).code, "approval_record_missing");
assert.equal(evaluateAutomationAction({...valid, taskType: "service_task_overdue"}).code, "task_type_not_supported");
assert.equal(evaluateAutomationAction({...valid, actionType: "unregistered_action"}).code, "unknown_action");

const policy = getAutomationAction("send_supplier_email");
assert.equal(policy.approvalRequired, true);
assert.equal(policy.idempotencyRequired, true);
assert.equal(policy.automaticRetry, false);
assert.equal(policy.sideEffect, "external");
assert.ok(policy.approvalRoles.includes("manager"));
assert.ok(!policy.allowedRoles.includes("viewer"));
console.log("Central automation action registry regression tests passed.");
