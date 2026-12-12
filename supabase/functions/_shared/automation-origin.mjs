/**
 * Exact-origin policy shared by browser-facing automation endpoints.
 * Server-to-server requests without an Origin header remain possible; a
 * browser Origin is denied unless APP_BASE_URL is configured and matches.
 */
export function evaluateAutomationOrigin(origin, appBaseUrl) {
  const requestOrigin = String(origin || "").trim();
  if (!requestOrigin) return { allowed: true, corsOrigin: null, reason: null };
  const configuredUrl = String(appBaseUrl || "").trim();
  if (!configuredUrl) {
    return { allowed: false, corsOrigin: null, reason: "APP_BASE_URL is not configured" };
  }
  let configuredOrigin;
  try {
    const parsed = new URL(configuredUrl);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return { allowed: false, corsOrigin: null, reason: "APP_BASE_URL must use HTTP or HTTPS" };
    }
    configuredOrigin = parsed.origin;
  } catch {
    return { allowed: false, corsOrigin: null, reason: "APP_BASE_URL is invalid" };
  }
  if (requestOrigin !== configuredOrigin) {
    return { allowed: false, corsOrigin: configuredOrigin, reason: "Request origin does not match APP_BASE_URL" };
  }
  return { allowed: true, corsOrigin: requestOrigin, reason: null };
}
