export function evaluateExecutionReconciliation({
  currentStatus,
  outcome,
  evidence,
  providerReference = ""
} = {}) {
  const status = String(currentStatus || "");
  const result = String(outcome || "");
  const note = String(evidence || "").trim();
  const reference = String(providerReference || "").trim();

  if (!["claimed", "unknown"].includes(status)) {
    return { allowed: false, reason: "Only claimed or unknown executions can be reconciled" };
  }
  if (!["confirmed_sent", "confirmed_not_sent"].includes(result)) {
    return { allowed: false, reason: "A confirmed provider outcome is required" };
  }
  if (note.length < 20 || note.length > 1000) {
    return { allowed: false, reason: "Reconciliation evidence must contain 20 to 1000 characters" };
  }
  if (reference.length > 255) {
    return { allowed: false, reason: "Provider reference is too long" };
  }
  if (result === "confirmed_sent" && !reference) {
    return { allowed: false, reason: "A provider reference is required to confirm delivery" };
  }

  return {
    allowed: true,
    executionStatus: result === "confirmed_sent" ? "succeeded" : "failed",
    taskStatus: result === "confirmed_sent" ? "completed" : "failed",
    mayDispatchProvider: false
  };
}
