-- Tenant-scoped command-center summary. Read-only aggregation; no operational side effects.
create or replace function public.get_organization_command_center(_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_products integer := 0;
  v_stockout integer := 0;
  v_low_stock integer := 0;
  v_open_orders integer := 0;
  v_overdue_orders integer := 0;
  v_pending_tasks integer := 0;
  v_critical_tasks integer := 0;
  v_runs_30d integer := 0;
  v_finished_runs_30d integer := 0;
  v_succeeded_runs_30d integer := 0;
  v_failed_runs_30d integer := 0;
  v_unknown_executions integer := 0;
  v_success_rate numeric(5,2) := 0;
  v_recent_activity jsonb := '[]'::jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;
  if not public.is_org_member(_organization_id) then
    raise exception 'Organization membership required';
  end if;

  select count(*)::integer into v_products
  from public.products p
  where p.organization_id = _organization_id and p.active;

  with stock as (
    select p.id,
      coalesce(sum(b.on_hand - b.reserved),0) as available,
      greatest(coalesce(p.reorder_point,p.safety_stock,0),0) as threshold
    from public.products p
    left join public.inventory_balances b
      on b.organization_id = p.organization_id and b.product_id = p.id
    where p.organization_id = _organization_id and p.active
    group by p.id,p.reorder_point,p.safety_stock
  )
  select
    count(*) filter (where available <= 0)::integer,
    count(*) filter (where available > 0 and available <= threshold and threshold > 0)::integer
  into v_stockout,v_low_stock
  from stock;

  select
    count(*) filter (where status not in ('completed','cancelled'))::integer,
    count(*) filter (where status not in ('completed','cancelled') and expected_date < current_date)::integer
  into v_open_orders,v_overdue_orders
  from public.purchase_orders
  where organization_id = _organization_id;

  select
    count(*) filter (where status in ('pending','approved','in_progress'))::integer,
    count(*) filter (where status in ('pending','approved','in_progress') and priority in ('critical','high'))::integer
  into v_pending_tasks,v_critical_tasks
  from public.automation_tasks
  where organization_id = _organization_id;

  select
    count(*)::integer,
    count(*) filter (where status in ('succeeded','partial','failed'))::integer,
    count(*) filter (where status = 'succeeded')::integer,
    count(*) filter (where status = 'failed')::integer
  into v_runs_30d,v_finished_runs_30d,v_succeeded_runs_30d,v_failed_runs_30d
  from public.automation_runs
  where organization_id = _organization_id
    and started_at >= now() - interval '30 days';

  if v_finished_runs_30d > 0 then
    v_success_rate := round((v_succeeded_runs_30d::numeric / v_finished_runs_30d) * 100,2);
  end if;

  select count(*)::integer into v_unknown_executions
  from public.automation_action_executions
  where organization_id = _organization_id and status in ('claimed','unknown');

  select coalesce(jsonb_agg(jsonb_build_object(
    'event_type',event_type,
    'summary',summary,
    'created_at',created_at
  ) order by created_at desc),'[]'::jsonb)
  into v_recent_activity
  from (
    select event_type,summary,created_at
    from public.activity_events
    where organization_id = _organization_id
    order by created_at desc
    limit 8
  ) recent;

  return jsonb_build_object(
    'generated_at',now(),
    'inventory',jsonb_build_object(
      'active_products',v_products,
      'stockout_products',v_stockout,
      'low_stock_products',v_low_stock
    ),
    'purchasing',jsonb_build_object(
      'open_orders',v_open_orders,
      'overdue_orders',v_overdue_orders
    ),
    'automation',jsonb_build_object(
      'open_tasks',v_pending_tasks,
      'high_priority_tasks',v_critical_tasks,
      'runs_30d',v_runs_30d,
      'finished_runs_30d',v_finished_runs_30d,
      'succeeded_runs_30d',v_succeeded_runs_30d,
      'failed_runs_30d',v_failed_runs_30d,
      'success_rate_30d',v_success_rate,
      'ambiguous_executions',v_unknown_executions
    ),
    'recent_activity',v_recent_activity
  );
end;
$$;

revoke all on function public.get_organization_command_center(uuid) from public, anon;
grant execute on function public.get_organization_command_center(uuid) to authenticated;
alter function public.get_organization_command_center(uuid)
  set search_path = pg_catalog, public, auth, pg_temp;
