-- Cover permission audit foreign keys for deletion checks and actor/target lookups.
create index if not exists organization_member_permission_overrides_updated_by_idx
  on public.organization_member_permission_overrides(updated_by);
create index if not exists organization_permission_events_actor_id_idx
  on public.organization_permission_events(actor_id);
create index if not exists organization_permission_events_target_user_id_idx
  on public.organization_permission_events(target_user_id);
