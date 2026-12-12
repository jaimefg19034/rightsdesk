import assert from "node:assert/strict";
import { buildAutomationTaskDedupeIndex, hasAutomationTaskDuplicate } from "../supabase/functions/run-automations/dedupe.mjs";
import { readFileSync } from "node:fs";

const now = Date.parse("2026-12-08T12:00:00.000Z");
const day = 24 * 60 * 60 * 1000;
const tasks = [
  { task_type: "late_order_followup", status: "pending", created_at: "2026-10-01T10:00:00.000Z", evidence: { local_key: "order-old-open" } },
  { task_type: "replenishment", status: "approved", created_at: "2026-11-01T10:00:00.000Z", evidence: { local_key: "sku-approved" } },
  { task_type: "data_quality", status: "in_progress", created_at: "2026-11-15T10:00:00.000Z", evidence: { local_key: "sku-in-progress" } },
  { task_type: "late_order_followup", status: "completed", created_at: new Date(now - 3 * day).toISOString(), evidence: { local_key: "order-recent-closed" } },
  { task_type: "late_order_followup", status: "dismissed", created_at: new Date(now - 10 * day).toISOString(), evidence: { local_key: "order-old-dismissed" } },
  { task_type: "late_order_followup", status: "pending", created_at: "invalid-date", evidence: { local_key: "order-invalid-date-open" } },
  { task_type: "late_order_followup", status: "completed", created_at: new Date(now + day).toISOString(), evidence: { local_key: "order-future-created" } },
];

const index = buildAutomationTaskDedupeIndex(tasks, now);
assert.equal(hasAutomationTaskDuplicate(index, "late_order_followup", "order-old-open"), true, "old active tasks remain deduplicated");
assert.equal(hasAutomationTaskDuplicate(index, "replenishment", "sku-approved"), true, "approved tasks remain deduplicated");
assert.equal(hasAutomationTaskDuplicate(index, "data_quality", "sku-in-progress"), true, "in-progress tasks remain deduplicated");
assert.equal(hasAutomationTaskDuplicate(index, "late_order_followup", "order-recent-closed"), true, "recently closed tasks have a seven-day cooldown");
assert.equal(hasAutomationTaskDuplicate(index, "late_order_followup", "order-old-dismissed"), false, "old dismissed tasks may be reconsidered");
assert.equal(hasAutomationTaskDuplicate(index, "late_order_followup", "order-invalid-date-open"), true, "active tasks remain deduplicated even with invalid timestamps");
assert.equal(hasAutomationTaskDuplicate(index, "late_order_followup", "order-future-created"), false, "future timestamps do not create a false cooldown");
assert.equal(hasAutomationTaskDuplicate(index, "replenishment", "order-old-open"), false, "task types are isolated in the dedupe key");
assert.equal(buildAutomationTaskDedupeIndex(null, now).size, 0, "invalid input safely produces an empty index");

const scheduler = readFileSync("supabase/functions/run-automations/index.ts", "utf8");
assert.match(scheduler, /buildAutomationTaskDedupeIndex/);
assert.match(scheduler, /hasAutomationTaskDuplicate/);
assert.match(scheduler, /status\.in\.\(pending,approved,in_progress\)/);
assert.match(scheduler, /\.range\(offset,offset\+499\)/);
assert.doesNotMatch(scheduler, /\.gte\("created_at",dedupeSince\)\.limit\(500\)/);

console.log("Automation task deduplication tests passed.");
