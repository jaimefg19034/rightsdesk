import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../supabase/migrations/202612080006_organization_seat_entitlements.sql", import.meta.url), "utf8");
const invite = await readFile(new URL("../supabase/functions/invite-member/index.ts", import.meta.url), "utf8");
const ui = await readFile(new URL("../prototype/stockpulse/saas.js", import.meta.url), "utf8");

for (const marker of [
  "add column if not exists max_members",
  "when 'trial' then 2",
  "when 'starter' then 3",
  "when 'growth' then 10",
  "when 'scale' then 30",
  "create table public.organization_member_seat_reservations",
  "create or replace function public.reserve_organization_member_seat",
  "create or replace function public.release_organization_member_seat",
  "create or replace function public.get_organization_seat_usage",
  "for update",
  "interval '30 minutes'",
  "Organization member limit reached",
]) {
  assert.ok(migration.includes(marker), "Missing seat entitlement safeguard: " + marker);
}
assert.match(migration, /grant execute on function public\.reserve_organization_member_seat\(uuid,text\) to service_role/);
assert.match(migration, /grant execute on function public\.release_organization_member_seat\(uuid,uuid\) to service_role/);
assert.match(migration, /grant execute on function public\.get_organization_seat_usage\(uuid\) to authenticated/);
assert.match(migration, /unique \(organization_id, email\)/);
assert.match(migration, /An invitation for this email is already in progress/);

const reserveAt = invite.indexOf('rpc("reserve_organization_member_seat"');
const inviteAt = invite.indexOf("inviteUserByEmail");
const insertAt = invite.indexOf('.from("organization_members").insert');
const releaseAt = invite.indexOf('rpc("release_organization_member_seat"');
assert.ok(reserveAt >= 0 && reserveAt < inviteAt, "Seat must be reserved before sending the Auth invitation");
assert.ok(inviteAt < insertAt && insertAt < releaseAt, "Membership must be inserted before releasing the seat reservation");
assert.ok(invite.includes("This email is already a member"), "Existing members must not be re-invited or have their role overwritten");
assert.ok(invite.includes("evaluateAutomationOrigin"), "Invitation endpoint must enforce the shared origin policy");
assert.ok(!invite.includes('.from("organization_members").upsert'), "Invitation flow must not silently overwrite an existing member role");

assert.ok(ui.includes("get_organization_seat_usage"), "Team UI must load server-authoritative seat usage");
assert.ok(ui.includes("seatCapacityAvailable"), "Team UI must disable invites when no seat is available or usage cannot be checked");
assert.ok(ui.includes("members_limit"), "Team UI must display plan member limits");
console.log("Organization seat entitlement regression tests passed");
