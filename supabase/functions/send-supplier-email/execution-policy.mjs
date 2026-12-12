export function buildExecutionIdempotencyKey(taskId, actionType) {
  const id = String(taskId || "").trim();
  const action = String(actionType || "").trim();
  if (!id || !/^[a-z][a-z0-9_]{2,63}$/.test(action)) {
    throw new Error("A task ID and valid action type are required");
  }
  return id + ":" + action + ":v1";
}

export function classifyProviderOutcome({ networkError = false, httpOk = false } = {}) {
  if (networkError) return "unknown";
  return httpOk ? "succeeded" : "failed";
}

export function isExecutionRetryBlocked(status) {
  return ["claimed", "succeeded", "failed", "unknown"].includes(String(status || ""));
}
