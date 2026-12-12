// Prevent repeat recommendations while an earlier task is still active,
// even if it is older than the recent-closure cooldown window.
const ACTIVE_STATUSES = new Set(["pending", "approved", "in_progress"]);

export function buildAutomationTaskDedupeIndex(tasks, now = Date.now(), dedupeWindowMs = 7 * 24 * 60 * 60 * 1000) {
  const index = new Set();
  for (const task of Array.isArray(tasks) ? tasks : []) {
    const taskType = String(task?.task_type || "");
    const localKey = String(task?.evidence?.local_key || "");
    if (!taskType || !localKey) continue;

    const status = String(task?.status || "");
    const createdAt = Date.parse(task?.created_at || "");
    const age = now - createdAt;
    const recentlyCreated = Number.isFinite(createdAt) && age >= 0 && age <= dedupeWindowMs;
    if (ACTIVE_STATUSES.has(status) || recentlyCreated) {
      index.add(taskType + ":" + localKey);
    }
  }
  return index;
}

export function hasAutomationTaskDuplicate(index, taskType, localKey) {
  return index instanceof Set && index.has(String(taskType || "") + ":" + String(localKey || ""));
}
