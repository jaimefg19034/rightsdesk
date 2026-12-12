/**
 * STOCKPULSE central automation action registry.
 *
 * Every externally consequential action must be registered here before an
 * Edge Function can execute it. Unknown actions fail closed.
 */
const ACTIONS = Object.freeze({
  send_supplier_email: Object.freeze({
    version: 1,
    taskTypes: Object.freeze(["late_order_followup"]),
    allowedRoles: Object.freeze(["owner", "admin", "manager", "operator"]),
    approvalRequired: true,
    approvalRoles: Object.freeze(["owner", "admin", "manager"]),
    risk: "external_communication",
    sideEffect: "external",
    provider: "resend",
    idempotencyRequired: true,
    automaticRetry: false,
    dryRunSupported: false
  })
});

export function getAutomationAction(actionType) {
  const key = String(actionType || "").trim();
  return Object.prototype.hasOwnProperty.call(ACTIONS, key) ? ACTIONS[key] : null;
}

export function listAutomationActions() {
  return Object.entries(ACTIONS).map(([actionType, definition]) => ({
    actionType,
    ...definition,
    taskTypes: [...definition.taskTypes],
    allowedRoles: [...definition.allowedRoles],
    approvalRoles: [...definition.approvalRoles]
  }));
}

/**
 * @param {{actionType?: string, taskType?: string, role?: string, taskStatus?: string, hasApprovedDecision?: boolean}} [input]
 */
export function evaluateAutomationAction({
  actionType,
  taskType,
  role,
  taskStatus,
  hasApprovedDecision = false
} = {}) {
  const action = getAutomationAction(actionType);
  if (!action) return { allowed: false, code: "unknown_action", reason: "Action is not registered" };
  if (!action.taskTypes.includes(String(taskType || ""))) {
    return { allowed: false, code: "task_type_not_supported", reason: "Action does not support this task type" };
  }
  if (!action.allowedRoles.includes(String(role || ""))) {
    return { allowed: false, code: "role_not_allowed", reason: "Role cannot execute this action" };
  }
  if (taskStatus !== "approved") {
    return { allowed: false, code: "approval_required", reason: "Task must be approved before execution" };
  }
  if (action.approvalRequired && !hasApprovedDecision) {
    return { allowed: false, code: "approval_record_missing", reason: "A recorded approval decision is required" };
  }
  return {
    allowed: true,
    code: "allowed",
    actionType,
    version: action.version,
    risk: action.risk,
    sideEffect: action.sideEffect,
    provider: action.provider,
    idempotencyRequired: action.idempotencyRequired,
    automaticRetry: action.automaticRetry,
    dryRunSupported: action.dryRunSupported
  };
}
