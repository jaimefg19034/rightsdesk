import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const migration = readFileSync("supabase/migrations/202612080010_member_permissions.sql","utf8");
const enforcement = readFileSync("supabase/migrations/202612080011_member_permission_rpc_enforcement.sql","utf8");
const auditReader = readFileSync("supabase/migrations/202612080016_member_permission_audit_reader.sql","utf8");
const receiptPermissionFix = readFileSync("supabase/migrations/202612080017_purchase_receipt_permission_transition.sql","utf8");
const ui = readFileSync("prototype/stockpulse/saas.js","utf8");
const html = readFileSync("prototype/stockpulse/index.html","utf8");

for (const marker of [
  "organization_member_permission_overrides",
  "organization_permission_events",
  "role_can_hold_permission",
  "role_default_permission",
  "has_org_permission_for_user",
  "has_org_permission(_organization_id uuid,_permission text)",
  "get_organization_member_permissions",
  "set_organization_member_permission",
  "as restrictive",
  "reset_to_role_default",
  "Administrative member permissions cannot be overridden",
  "This permission exceeds the target member role ceiling",
  "revoke all on public.organization_member_permission_overrides",
]) {
  assert.ok(migration.includes(marker), "missing permission-system safeguard: " + marker);
}
assert.match(migration,/foreign key\s*\(organization_id,user_id\)\s*references public\.organization_members/i);
assert.match(migration,/create policy %I on public\.%I as restrictive/i);
assert.match(migration,/grant execute on function public\.set_organization_member_permission\(uuid,uuid,text,boolean\) to authenticated/i);
assert.match(migration,/grant execute on function public\.has_org_permission\(uuid,text\) to authenticated/i);
assert.doesNotMatch(migration,/grant\s+(?:select|insert|update|delete).*organization_member_permission_overrides.*authenticated/i);

// Operators have purchasing.receive by default but intentionally lack
// purchasing.manage. Receiving a PO changes its status, so the row trigger
// must authorize that specific transition with the receiving capability.
assert.match(receiptPermissionFix,/create or replace function public\.enforce_member_permission_on_write\(\)/);
assert.match(receiptPermissionFix,/old\.status in \('approved','sent','partially_received'\)[\s\S]*new\.status in \('partially_received','completed'\)[\s\S]*v_permission := 'purchasing\.receive'/);
assert.match(receiptPermissionFix,/v_permission := 'purchasing\.manage'/);
assert.match(receiptPermissionFix,/set search_path = pg_catalog, public, auth, pg_temp/);

// The trigger transition is only one part of the end-to-end receipt path.
// The receipt RPC creates the stock movement through apply_stock_movement(),
// whose separate inventory.manage check remains an intentional boundary.
const receiveStart = enforcement.indexOf("create or replace function public.receive_purchase_order_line(");
const receiveEnd = enforcement.indexOf("\ncreate or replace function", receiveStart + 1);
const receiveRpc = receiveStart >= 0 ? enforcement.slice(receiveStart, receiveEnd >= 0 ? receiveEnd : undefined) : "";
const movementStart = enforcement.indexOf("create or replace function public.apply_stock_movement(");
const movementEnd = enforcement.indexOf("\ncreate or replace function", movementStart + 1);
const stockMovementRpc = movementStart >= 0 ? enforcement.slice(movementStart, movementEnd >= 0 ? movementEnd : undefined) : "";
assert.ok(receiveRpc.includes("has_org_permission(_organization_id,'purchasing.receive')"), "receipt RPC must require purchasing.receive");
assert.ok(receiveRpc.includes("perform public.apply_stock_movement("), "accepted receipt units must use the stock-movement ledger");
assert.ok(stockMovementRpc.includes("has_org_permission(_organization_id,'inventory.manage')"), "stock movement must retain inventory.manage authorization");
assert.ok(receiveRpc.indexOf("perform public.apply_stock_movement(") > receiveRpc.indexOf("insert into public.purchase_order_receipts"), "receipt ledger must be written before the atomic stock movement");

for (const marker of [
  "enforce_member_permission_on_write",
  "create trigger sp_member_permission_guard before insert on public.stock_movements",
  "has_org_permission(_organization_id,'purchasing.approve')",
  "has_org_permission(_organization_id,'automation.approve')",
  "has_org_permission_for_user(_organization_id,_actor_id,'automation.run')",
]) {
  assert.ok(enforcement.includes(marker), "missing privileged RPC permission enforcement: " + marker);
}

for (const marker of [
  "saasPermissionPanel",
  "saasPermissionMember",
  "saasPermissionEditor",
  "saasPermissionAudit",
  "get_organization_permission_events",
  "get_organization_member_permissions",
  "set_organization_member_permission",
  "MEMBER_PERMISSION_CEILINGS",
  "data-member-permission",
  "refreshMemberPermissionEditor",
]) {
  assert.ok(ui.includes(marker) || html.includes(marker), "missing member permission UI integration: " + marker);
}
assert.match(ui,/await refreshMemberPermissionEditor\(members\)/);
assert.match(ui,/set_organization_member_permission/);

// Permission changes must reconcile the visible checkbox with the server even
// when the RPC fails, and successful changes must refresh the audit ledger.
const permissionMutation = ui.match(/async function setMemberPermission\(permissionKey,allowed\)\s*\{([\s\S]*?)\n\}/)?.[1] || "";
assert.ok(permissionMutation.includes("await loadMemberPermissionEditor();"), "permission editor must reload the server-authoritative value");
assert.ok(permissionMutation.indexOf("await loadMemberPermissionEditor();") < permissionMutation.indexOf("if(error)throw error;"), "permission editor must roll back optimistic UI state before surfacing RPC errors");
assert.ok(permissionMutation.includes("await refreshMemberPermissionAudit();"), "permission mutation must refresh the audit panel");

assert.match(html,/id="saasPermissionPanel"/);
assert.match(html,/id="saasPermissionMember"/);
assert.match(html,/id="saasPermissionEditor"/);
assert.ok(auditReader.includes("get_organization_permission_events"));
assert.ok(auditReader.includes("Only organization owners and admins can read permission audit events"));
assert.ok(auditReader.includes("grant execute on function public.get_organization_permission_events(uuid,integer) to authenticated"));
execFileSync("node",["--check","prototype/stockpulse/saas.js"],{stdio:"inherit"});
console.log("Granular member permissions schema, RLS policy guards and SaaS UI checks passed.");
