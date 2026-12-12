import assert from "node:assert/strict";
import { evaluateAutomationOrigin } from "../supabase/functions/_shared/automation-origin.mjs";

assert.deepEqual(
  evaluateAutomationOrigin("https://app.stockpulse.example", "https://app.stockpulse.example/"),
  { allowed: true, corsOrigin: "https://app.stockpulse.example", reason: null }
);
assert.equal(evaluateAutomationOrigin("https://evil.example", "https://app.stockpulse.example").allowed, false);
assert.equal(evaluateAutomationOrigin("https://app.stockpulse.example", "").allowed, false);
assert.equal(evaluateAutomationOrigin("https://app.stockpulse.example", "not a url").allowed, false);
assert.equal(evaluateAutomationOrigin("https://app.stockpulse.example", "ftp://app.stockpulse.example").allowed, false);
const serverToServer = evaluateAutomationOrigin("", "");
assert.equal(serverToServer.allowed, true);
assert.equal(serverToServer.corsOrigin, null);
console.log("Automation origin policy tests passed");
