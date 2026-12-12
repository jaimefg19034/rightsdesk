-- Granular organization-member permissions. Existing role policies remain as
-- permissive ceilings; restrictive policies below enforce the effective grant.
create table public.organization_member_permission_overrides (
  organization_id uuid not null,
  user_id uuid not null,
  permission_key text not null check (permission_key in (
    'inventory.read','inventory.manage','inventory.admin',
    'purchasing.read','purchasing.create','purchasing.manage','purchasing.receive','purchasing.approve','purchasing.admin',
    'automation.read','automation.run','automation.approve','automation.manage','automation.audit',
    'analytics.read','analytics.manage',
    'workspace.read','workspace.write',
    'activity.read','activity.write',
    'team.read','team.manage',
    'settings.manage','billing.read','billing.manage','integrations.manage'
  )),
  allowed boolean not null,
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now(),
  primary key (organization_id,user_id,permission_key),
  foreign key (organization_id,user_id)
    references public.organization_members(organization_id,user_id) on delete cascade
);
create index organization_member_permission_overrides_user_idx
  on public.organization_member_permission_overrides(user_id,organization_id);

create table public.organization_permission_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid not null references auth.users(id),
  target_user_id uuid not null references auth.users(id),
  permission_key text not null,
  prior_allowed boolean,
  next_allowed boolean,
  event_type text not null check (event_type in ('permission_overridden','permission_reset')),
  created_at timestamptz not null default now()
);
create index organization_permission_events_org_date_idx
  on public.organization_permission_events(organization_id,created_at desc);

alter table public.organization_member_permission_overrides enable row level security;
alter table public.organization_permission_events enable row level security;
revoke all on public.organization_member_permission_overrides,
  public.organization_permission_events from anon, authenticated;

-- Role ceilings are intentionally separate from role defaults. Overrides can
-- tailor access within a role's ceiling but cannot promote a user into an
-- administrative, billing, team-management or integration-management role.
create or replace function public.role_can_hold_permission(_role public.organization_role,_permission text)
returns boolean
language sql immutable
set search_path = pg_catalog, public
as $$
  select case _permission
    when 'inventory.read' then true
    when 'inventory.manage' then _role in ('owner','admin','manager','operator')
    when 'inventory.admin' then _role in ('owner','admin','manager')
    when 'purchasing.read' then true
    when 'purchasing.create' then _role in ('owner','admin','manager','operator')
    when 'purchasing.manage' then _role in ('owner','admin','manager')
    when 'purchasing.receive' then _role in ('owner','admin','manager','operator')
    when 'purchasing.approve' then _role in ('owner','admin','manager')
    when 'purchasing.admin' then _role in ('owner','admin')
    when 'automation.read' then true
    when 'automation.run' then _role in ('owner','admin','manager','operator')
    when 'automation.approve' then _role in ('owner','admin','manager')
    when 'automation.manage' then _role in ('owner','admin','manager')
    when 'automation.audit' then _role in ('owner','admin','manager')
    when 'analytics.read' then _role in ('owner','admin','manager','operator','viewer')
    when 'analytics.manage' then _role in ('owner','admin','manager','operator')
    when 'workspace.read' then true
    when 'workspace.write' then _role in ('owner','admin','manager','operator')
    when 'activity.read' then true
    when 'activity.write' then true
    when 'team.read' then true
    when 'team.manage' then _role in ('owner','admin')
    when 'settings.manage' then _role in ('owner','admin')
    when 'billing.read' then _role in ('owner','admin')
    when 'billing.manage' then _role = 'owner'
    when 'integrations.manage' then _role in ('owner','admin')
    else false
  end;
$$;

create or replace function public.role_default_permission(_role public.organization_role,_permission text)
returns boolean
language sql immutable
set search_path = pg_catalog, public
as $$
  select case
    when _role = 'owner' then true
    when _role = 'admin' then _permission <> 'billing.manage'
    when _role = 'manager' then _permission in (
      'inventory.read','inventory.manage',
      'purchasing.read','purchasing.create','purchasing.manage','purchasing.receive','purchasing.approve',
      'automation.read','automation.run','automation.approve','automation.manage','automation.audit',
      'analytics.read','analytics.manage','workspace.read','workspace.write','activity.read','activity.write','team.read'
    )
    when _role = 'operator' then _permission in (
      'inventory.read','inventory.manage',
      'purchasing.read','purchasing.create','purchasing.receive',
      'automation.read','automation.run','analytics.read','analytics.manage',
      'workspace.read','workspace.write','activity.read','activity.write','team.read'
    )
    when _role = 'viewer' then _permission in (
      'inventory.read','purchasing.read','automation.read','analytics.read',
      'workspace.read','activity.read','team.read'
    )
    else false
  end;
$$;

create or replace function public.has_org_permission_for_user(
  _organization_id uuid,_user_id uuid,_permission text
)
returns boolean
language plpgsql stable security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_role public.organization_role;
  v_override boolean;
begin
  if _organization_id is null or _user_id is null or _permission is null then return false; end if;
  select role into v_role from public.organization_members
  where organization_id = _organization_id and user_id = _user_id;
  if not found then return false; end if;
  if not public.role_can_hold_permission(v_role,_permission) then return false; end if;
  select allowed into v_override from public.organization_member_permission_overrides
  where organization_id = _organization_id and user_id = _user_id and permission_key = _permission;
  if found then return v_override; end if;
  return public.role_default_permission(v_role,_permission);
end;
$$;

create or replace function public.has_org_permission(_organization_id uuid,_permission text)
returns boolean
language sql stable security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
  select public.has_org_permission_for_user(_organization_id,(select auth.uid()),_permission);
$$;

create or replace function public.get_organization_member_permissions(
  _organization_id uuid,_member_user_id uuid
)
returns jsonb
language plpgsql stable security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare v_result jsonb;
begin
  if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
  if not public.has_org_role(_organization_id,array['owner','admin']::public.organization_role[]) then
    raise exception 'Only organization owners and admins can inspect member permissions';
  end if;
  if not exists (select 1 from public.organization_members
    where organization_id=_organization_id and user_id=_member_user_id) then
    raise exception 'Target member does not belong to this organization';
  end if;
  select jsonb_object_agg(k,public.has_org_permission_for_user(_organization_id,_member_user_id,k))
  into v_result
  from unnest(array[
    'inventory.read','inventory.manage','inventory.admin',
    'purchasing.read','purchasing.create','purchasing.manage','purchasing.receive','purchasing.approve','purchasing.admin',
    'automation.read','automation.run','automation.approve','automation.manage','automation.audit',
    'analytics.read','analytics.manage','workspace.read','workspace.write',
    'activity.read','activity.write','team.read','team.manage','settings.manage',
    'billing.read','billing.manage','integrations.manage'
  ]) as k;
  return coalesce(v_result,'{}'::jsonb);
end;
$$;

create or replace function public.set_organization_member_permission(
  _organization_id uuid,_member_user_id uuid,_permission_key text,_allowed boolean
)
returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_actor uuid := (select auth.uid());
  v_target_role public.organization_role;
  v_prior boolean;
  v_default boolean;
begin
  if v_actor is null then raise exception 'Authentication required'; end if;
  if not public.has_org_role(_organization_id,array['owner','admin']::public.organization_role[]) then
    raise exception 'Only organization owners and admins can manage member permissions';
  end if;
  if _permission_key not in (
    'inventory.read','inventory.manage','inventory.admin',
    'purchasing.read','purchasing.create','purchasing.manage','purchasing.receive','purchasing.approve',
    'automation.read','automation.run','automation.approve','automation.manage',
    'analytics.read','analytics.manage','workspace.read','workspace.write'
  ) then raise exception 'This permission is reserved and cannot be overridden'; end if;

  select role into v_target_role from public.organization_members
  where organization_id=_organization_id and user_id=_member_user_id for update;
  if not found then raise exception 'Target member does not belong to this organization'; end if;
  if v_target_role in ('owner','admin') then
    raise exception 'Administrative member permissions cannot be overridden';
  end if;
  if _allowed is true and not public.role_can_hold_permission(v_target_role,_permission_key) then
    raise exception 'This permission exceeds the target member role ceiling';
  end if;

  v_prior := public.has_org_permission_for_user(_organization_id,_member_user_id,_permission_key);
  v_default := public.role_default_permission(v_target_role,_permission_key);

  if _allowed is null or _allowed is not distinct from v_default then
    delete from public.organization_member_permission_overrides
    where organization_id=_organization_id and user_id=_member_user_id and permission_key=_permission_key;
    insert into public.organization_permission_events
      (organization_id,actor_id,target_user_id,permission_key,prior_allowed,next_allowed,event_type)
    values (_organization_id,v_actor,_member_user_id,_permission_key,v_prior,v_default,'permission_reset');
    return jsonb_build_object('ok',true,'permission',_permission_key,'allowed',v_default,'reset_to_role_default',true);
  end if;

  insert into public.organization_member_permission_overrides
    (organization_id,user_id,permission_key,allowed,updated_by,updated_at)
  values (_organization_id,_member_user_id,_permission_key,_allowed,v_actor,now())
  on conflict (organization_id,user_id,permission_key)
  do update set allowed=excluded.allowed,updated_by=excluded.updated_by,updated_at=now();

  insert into public.organization_permission_events
    (organization_id,actor_id,target_user_id,permission_key,prior_allowed,next_allowed,event_type)
  values (_organization_id,v_actor,_member_user_id,_permission_key,v_prior,_allowed,'permission_overridden');

  return jsonb_build_object('ok',true,'permission',_permission_key,'allowed',_allowed,'reset_to_role_default',false);
end;
$$;

-- Restrictive policies are combined with existing role policies using AND,
-- preventing the older broad role policies from bypassing member overrides.
do $$
declare r record;
begin
  for r in
    select * from (values
      ('organizations','SELECT','team.read'),
      ('organizations','UPDATE','settings.manage'),
      ('organization_members','SELECT','team.read'),
      ('warehouses','SELECT','inventory.read'),
      ('warehouses','INSERT','inventory.manage'),
      ('warehouses','UPDATE','inventory.manage'),
      ('warehouses','DELETE','inventory.admin'),
      ('products','SELECT','inventory.read'),
      ('products','INSERT','inventory.manage'),
      ('products','UPDATE','inventory.manage'),
      ('products','DELETE','inventory.admin'),
      ('inventory_balances','SELECT','inventory.read'),
      ('stock_movements','SELECT','inventory.read'),
      ('suppliers','SELECT','purchasing.read'),
      ('suppliers','INSERT','purchasing.manage'),
      ('suppliers','UPDATE','purchasing.manage'),
      ('suppliers','DELETE','purchasing.admin'),
      ('purchase_orders','SELECT','purchasing.read'),
      ('purchase_orders','INSERT','purchasing.create'),
      ('purchase_orders','UPDATE','purchasing.manage'),
      ('purchase_orders','DELETE','purchasing.admin'),
      ('purchase_order_lines','SELECT','purchasing.read'),
      ('purchase_order_lines','INSERT','purchasing.create'),
      ('purchase_order_lines','UPDATE','purchasing.manage'),
      ('purchase_order_lines','DELETE','purchasing.admin'),
      ('purchase_order_receipts','SELECT','purchasing.read'),
      ('sales_history','SELECT','analytics.read'),
      ('sales_history','INSERT','analytics.manage'),
      ('sales_history','UPDATE','analytics.manage'),
      ('sales_history','DELETE','analytics.manage'),
      ('automation_rules','SELECT','automation.read'),
      ('automation_rules','INSERT','automation.manage'),
      ('automation_rules','UPDATE','automation.manage'),
      ('automation_rules','DELETE','automation.manage'),
      ('automation_runs','SELECT','automation.read'),
      ('automation_runs','INSERT','automation.run'),
      ('automation_runs','UPDATE','automation.run'),
      ('automation_runs','DELETE','automation.manage'),
      ('automation_tasks','SELECT','automation.read'),
      ('automation_task_decisions','SELECT','automation.audit'),
      ('automation_action_executions','SELECT','automation.audit'),
      ('automation_execution_reconciliations','SELECT','automation.audit'),
      ('activity_events','SELECT','activity.read'),
      ('activity_events','INSERT','activity.write'),
      ('integration_connections','SELECT','integrations.manage'),
      ('integration_connections','INSERT','integrations.manage'),
      ('integration_connections','UPDATE','integrations.manage'),
      ('integration_connections','DELETE','integrations.manage'),
      ('organization_subscriptions','SELECT','billing.read'),
      ('workspace_snapshots','SELECT','workspace.read'),
      ('workspace_snapshots','INSERT','workspace.write'),
      ('workspace_snapshots','UPDATE','workspace.write')
    ) as p(tablename,cmd,permission_key)
  loop
    execute format(
      'create policy %I on public.%I as restrictive for %s to authenticated %s',
      'sp_perm_'||lower(r.cmd),
      r.tablename,
      r.cmd,
      case when r.cmd in ('SELECT','UPDATE','DELETE')
        then format('using (public.has_org_permission(%I,%L))',case when r.tablename='organizations' then 'id' else 'organization_id' end,r.permission_key)
        else format('with check (public.has_org_permission(%I,%L))',case when r.tablename='organizations' then 'id' else 'organization_id' end,r.permission_key)
      end
    );
  end loop;
end;
$$;

-- The helper is an authorization primitive, not a client-facing data API.
revoke all on function public.role_can_hold_permission(public.organization_role,text) from public,anon,authenticated;
revoke all on function public.role_default_permission(public.organization_role,text) from public,anon,authenticated;
revoke all on function public.has_org_permission_for_user(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.has_org_permission_for_user(uuid,uuid,text) to service_role;
revoke all on function public.has_org_permission(uuid,text) from public,anon;
grant execute on function public.has_org_permission(uuid,text) to authenticated;
revoke all on function public.get_organization_member_permissions(uuid,uuid) from public,anon;
grant execute on function public.get_organization_member_permissions(uuid,uuid) to authenticated;
revoke all on function public.set_organization_member_permission(uuid,uuid,text,boolean) from public,anon;
grant execute on function public.set_organization_member_permission(uuid,uuid,text,boolean) to authenticated;

alter function public.has_org_permission(uuid,text) set search_path = pg_catalog, public, auth, pg_temp;
alter function public.has_org_permission_for_user(uuid,uuid,text) set search_path = pg_catalog, public, auth, pg_temp;
alter function public.get_organization_member_permissions(uuid,uuid) set search_path = pg_catalog, public, auth, pg_temp;
alter function public.set_organization_member_permission(uuid,uuid,text,boolean) set search_path = pg_catalog, public, auth, pg_temp;
