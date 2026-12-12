-- Server-authoritative feature entitlements for STOCKPULSE plans.
-- Values are internal validation defaults, not published commercial commitments.
alter table public.automation_plan_limits
  add column if not exists max_warehouses integer not null default 1 check (max_warehouses > 0),
  add column if not exists demand_intelligence_enabled boolean not null default false,
  add column if not exists advanced_integrations_enabled boolean not null default false,
  add column if not exists multi_company_enabled boolean not null default false;

update public.automation_plan_limits set
  max_warehouses = case plan_key when 'trial' then 1 when 'starter' then 1 when 'growth' then 5 when 'scale' then 50 else max_warehouses end,
  demand_intelligence_enabled = plan_key in ('growth','scale'),
  advanced_integrations_enabled = plan_key = 'scale',
  -- Multi-company remains disabled until cross-organization ownership and billing are implemented.
  multi_company_enabled = false;

create or replace function public.get_organization_entitlements(_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_subscription public.organization_subscriptions%rowtype;
  v_plan_key text := 'trial';
  v_status text := 'trialing';
  v_limits public.automation_plan_limits%rowtype;
  v_warehouse_count integer;
  v_integration_count integer;
begin
  if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
  if not public.is_org_member(_organization_id) then
    raise exception 'Organization membership required';
  end if;

  select * into v_subscription
  from public.organization_subscriptions
  where organization_id = _organization_id;
  if found then
    v_plan_key := v_subscription.plan_key;
    v_status := v_subscription.status;
  end if;

  if v_status not in ('active','trialing') then
    raise exception 'Entitlements unavailable while subscription is %', v_status;
  end if;

  select * into v_limits
  from public.automation_plan_limits
  where plan_key = v_plan_key;
  if not found then raise exception 'No entitlement policy configured for plan %', v_plan_key; end if;

  select count(*)::integer into v_warehouse_count
  from public.warehouses where organization_id = _organization_id;
  select count(*)::integer into v_integration_count
  from public.integration_connections
  where organization_id = _organization_id and status in ('pending','connected');

  return jsonb_build_object(
    'plan_key', v_plan_key,
    'subscription_status', v_status,
    'features', jsonb_build_object(
      'basic_automations', true,
      'demand_intelligence', v_limits.demand_intelligence_enabled,
      'multi_warehouse', v_limits.max_warehouses > 1,
      'advanced_integrations', v_limits.advanced_integrations_enabled,
      'multi_company', v_limits.multi_company_enabled
    ),
    'limits', jsonb_build_object(
      'max_warehouses', v_limits.max_warehouses
    ),
    'usage', jsonb_build_object(
      'warehouses', v_warehouse_count,
      'active_integrations', v_integration_count
    )
  );
end;
$$;

-- One trigger guard protects direct PostgREST writes as well as application UI.
-- Existing records are preserved after a downgrade; new premium usage is blocked.
create or replace function public.enforce_plan_feature_limits()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_org_id uuid;
  v_subscription public.organization_subscriptions%rowtype;
  v_plan_key text := 'trial';
  v_status text := 'trialing';
  v_limits public.automation_plan_limits%rowtype;
  v_count integer;
begin
  v_org_id := coalesce(new.organization_id, old.organization_id);
  if v_org_id is null then raise exception 'Organization is required'; end if;

  -- Serialize capacity checks with organization creation and other seat/usage reservations.
  perform 1 from public.organizations where id = v_org_id for update;
  if not found then raise exception 'Organization not found'; end if;

  select * into v_subscription
  from public.organization_subscriptions
  where organization_id = v_org_id;
  if found then
    v_plan_key := v_subscription.plan_key;
    v_status := v_subscription.status;
  end if;
  if v_status not in ('active','trialing') then
    raise exception 'This feature is unavailable while subscription is %', v_status;
  end if;

  select * into v_limits
  from public.automation_plan_limits
  where plan_key = v_plan_key;
  if not found then raise exception 'No entitlement policy configured for plan %', v_plan_key; end if;

  if tg_table_name = 'warehouses' then
    if tg_op = 'DELETE' then return old; end if;
    select count(*)::integer into v_count from public.warehouses
    where organization_id = v_org_id and id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid);
    if v_count >= v_limits.max_warehouses then
      raise exception 'Warehouse limit reached for plan % (maximum %)', v_plan_key, v_limits.max_warehouses;
    end if;
  elsif tg_table_name = 'sales_history' then
    if not v_limits.demand_intelligence_enabled then
      raise exception 'Demand intelligence is not included in plan %', v_plan_key;
    end if;
  elsif tg_table_name = 'integration_connections' then
    if not v_limits.advanced_integrations_enabled then
      raise exception 'Advanced integrations are not included in plan %', v_plan_key;
    end if;
  else
    raise exception 'Unsupported entitlement guard target';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists enforce_warehouse_plan_limit on public.warehouses;
create trigger enforce_warehouse_plan_limit
before insert or update of organization_id on public.warehouses
for each row execute function public.enforce_plan_feature_limits();

drop trigger if exists enforce_demand_intelligence_plan on public.sales_history;
create trigger enforce_demand_intelligence_plan
before insert or update of organization_id on public.sales_history
for each row execute function public.enforce_plan_feature_limits();

drop trigger if exists enforce_advanced_integrations_plan on public.integration_connections;
create trigger enforce_advanced_integrations_plan
before insert or update on public.integration_connections
for each row execute function public.enforce_plan_feature_limits();

revoke all on function public.get_organization_entitlements(uuid) from public, anon;
grant execute on function public.get_organization_entitlements(uuid) to authenticated;
revoke all on function public.enforce_plan_feature_limits() from public, anon, authenticated;

-- Explicitly pin the new privileged routines after their definitions exist.
alter function public.get_organization_entitlements(uuid)
  set search_path = pg_catalog, public, auth, pg_temp;
alter function public.enforce_plan_feature_limits()
  set search_path = pg_catalog, public, auth, pg_temp;
