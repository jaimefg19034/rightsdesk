import { evaluateAutomationAction, getAutomationAction } from "./automation-actions.mjs";

const MAX_EMAIL_BYTES = 8000;

function byteLength(value) {
  return new TextEncoder().encode(String(value ?? "")).length;
}

/**
 * @param {{actionType?: string, taskType?: string, role?: string, taskStatus?: string, hasApprovedDecision?: boolean, idempotencyKey?: string, requestHash?: string, payload?: {recipient?: string, subject?: string, text?: string}, dryRun?: boolean}} [input]
 * @returns {{allowed: false, code: string, reason: string} | {allowed: true, code: string, mode: string, action: {type: string, version: number, risk: string, sideEffect: string, provider: string}, idempotencyKey: string, requestHash: string, payload: {recipient: string, subject: string, text: string}}}
 * Prepare a side-effect-free execution plan. This module never calls providers
 * or mutates database state; callers must claim the idempotency key before
 * dispatching an external side effect.
 */
export function prepareAutomationExecution({
  actionType,
  taskType,
  role,
  taskStatus,
  hasApprovedDecision = false,
  idempotencyKey,
  requestHash,
  payload = {},
  dryRun = false
} = {}) {
  const definition = getAutomationAction(actionType);
  if (!definition) {
    return { allowed: false, code: "unknown_action", reason: "Action is not registered" };
  }

  const authorization = evaluateAutomationAction({
    actionType, taskType, role, taskStatus, hasApprovedDecision
  });
  if (!authorization.allowed) return authorization;

  if (dryRun && !definition.dryRunSupported) {
    return { allowed: false, code: "dry_run_unsupported", reason: "This action has no safe dry-run implementation" };
  }
  if (definition.idempotencyRequired && !String(idempotencyKey || "").trim()) {
    return { allowed: false, code: "idempotency_key_required", reason: "An idempotency key is required" };
  }
  if (definition.sideEffect === "external" && !/^[a-f0-9]{64}$/i.test(String(requestHash || ""))) {
    return { allowed: false, code: "request_hash_required", reason: "A SHA-256 request hash is required for external actions" };
  }

  let validatedPayload;
  if (actionType === "send_supplier_email") {
    const recipient = String(payload.recipient || "").trim();
    const subject = String(payload.subject || "").trim();
    const text = String(payload.text || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      return { allowed: false, code: "invalid_recipient", reason: "A valid recipient email is required" };
    }
    if (subject.length < 3 || subject.length > 180) {
      return { allowed: false, code: "invalid_subject", reason: "Email subject must contain 3–180 characters" };
    }
    if (text.length < 10 || byteLength(text) > MAX_EMAIL_BYTES) {
      return { allowed: false, code: "invalid_body", reason: "Email body must contain at least 10 characters and be at most 8 KB" };
    }
    validatedPayload = { recipient, subject, text };
  } else {
    return { allowed: false, code: "contract_missing", reason: "This registered action has no execution contract" };
  }

  return {
    allowed: true,
    code: "prepared",
    mode: dryRun ? "dry_run" : "execute",
    action: {
      type: actionType,
      version: definition.version,
      risk: definition.risk,
      sideEffect: definition.sideEffect,
      provider: definition.provider
    },
    idempotencyKey: String(idempotencyKey),
    requestHash: String(requestHash).toLowerCase(),
    payload: validatedPayload
  };
}

/**
 * Existing ledger entries are deliberately terminal for automatic retries.
 * A future retry feature must first implement provider-specific reconciliation.
 */
export function evaluateExecutionReplay({ existingStatus, actionType } = {}) {
  const definition = getAutomationAction(actionType);
  if (!definition) return { allowed: false, code: "unknown_action" };
  if (existingStatus) {
    return { allowed: false, code: "idempotency_key_already_used", reason: "An execution record already exists; reconcile it before any retry" };
  }
  return { allowed: true, code: "new_execution" };
}
