-- Read-only owner/admin view of the append-only member permission audit ledger.
create or replace function public.get_organization_permission_events(
  _organization_id uuid,
  _limit integer default 30
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_events jsonb;
begin
  if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
  if not public.has_org_role(_organization_id,array['owner','admin']::public.organization_role[]) then
    raise exception 'Only organization owners and admins can read permission audit events';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id',e.id,
    'actor_id',e.actor_id,
    'actor_email',coalesce(actor.email,e.actor_id::text),
    'target_user_id',e.target_user_id,
    'target_email',coalesce(target.email,e.target_user_id::text),
    'permission_key',e.permission_key,
    'prior_allowed',e.prior_allowed,
    'next_allowed',e.next_allowed,
    'event_type',e.event_type,
    'created_at',e.created_at
  ) order by e.created_at desc),'[]'::jsonb)
  into v_events
  from (
    select * from public.organization_permission_events
    where organization_id=_organization_id
    order by created_at desc
    limit greatest(1,least(coalesce(_limit,30),100))
  ) e
  left join auth.users actor on actor.id=e.actor_id
  left join auth.users target on target.id=e.target_user_id;
  return v_events;
end;
$$;

revoke all on function public.get_organization_permission_events(uuid,integer) from public,anon;
grant execute on function public.get_organization_permission_events(uuid,integer) to authenticated;
alter function public.get_organization_permission_events(uuid,integer)
  set search_path = pg_catalog, public, auth, pg_temp;
