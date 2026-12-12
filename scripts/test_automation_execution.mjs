import assert from "node:assert/strict";
import {
  buildExecutionIdempotencyKey,
  classifyProviderOutcome,
  isExecutionRetryBlocked
} from "../supabase/functions/send-supplier-email/execution-policy.mjs";

assert.equal(
  buildExecutionIdempotencyKey("task-123", "send_supplier_email"),
  "task-123:send_supplier_email:v1",
  "the execution key must be deterministic for a task/action pair"
);
assert.throws(() => buildExecutionIdempotencyKey("", "send_supplier_email"));
assert.throws(() => buildExecutionIdempotencyKey("task-123", "SEND EMAIL"));
assert.equal(classifyProviderOutcome({ networkError: true }), "unknown");
assert.equal(classifyProviderOutcome({ httpOk: false }), "failed");
assert.equal(classifyProviderOutcome({ httpOk: true }), "succeeded");
for (const status of ["claimed", "succeeded", "failed", "unknown"]) {
  assert.equal(isExecutionRetryBlocked(status), true, status + " must never be retried automatically");
}
assert.equal(isExecutionRetryBlocked("pending"), false);
console.log("Automation execution policy regression tests passed.");
