-- Enforce granular member permissions in SECURITY DEFINER write paths as well as RLS.
create or replace function public.enforce_member_permission_on_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_actor uuid := (select auth.uid());
  v_org uuid;
  v_permission text;
begin
  -- Trusted server-side Edge Functions use the service role and perform their
  -- own actor/approval checks before calling privileged RPCs.
  if v_actor is null then
    if tg_op='DELETE' then return old; else return new; end if;
  end if;

  if tg_table_name='organizations' then
    v_org := case when tg_op='DELETE' then old.id else new.id end;
    v_permission := 'settings.manage';
  else
    v_org := case when tg_op='DELETE' then old.organization_id else new.organization_id end;
  end if;

  if tg_table_name in ('products','warehouses','stock_movements') then
    v_permission := case when tg_op='DELETE' then 'inventory.admin' else 'inventory.manage' end;
  elsif tg_table_name='suppliers' then
    v_permission := case when tg_op='DELETE' then 'purchasing.admin' else 'purchasing.manage' end;
  elsif tg_table_name='purchase_orders' then
    if tg_op='INSERT' then v_permission:='purchasing.create';
    elsif tg_op='DELETE' then v_permission:='purchasing.admin';
    elsif new.status='approved' and old.status is distinct from new.status then v_permission:='purchasing.approve';
    else v_permission:='purchasing.manage'; end if;
  elsif tg_table_name='purchase_order_lines' then
    v_permission := case when tg_op='INSERT' then 'purchasing.create'
      when tg_op='DELETE' then 'purchasing.admin' else 'purchasing.manage' end;
  elsif tg_table_name='purchase_order_receipts' then
    v_permission := 'purchasing.receive';
  elsif tg_table_name='sales_history' then
    v_permission := 'analytics.manage';
  elsif tg_table_name='automation_rules' then
    v_permission := 'automation.manage';
  elsif tg_table_name='automation_runs' then
    v_permission := case when tg_op='DELETE' then 'automation.manage' else 'automation.run' end;
  elsif tg_table_name='automation_tasks' then
    if tg_op='UPDATE' and old.status='pending' and new.status in ('approved','dismissed') then
      v_permission := 'automation.approve';
    else v_permission := 'automation.run'; end if;
  elsif tg_table_name='automation_task_decisions' then
    v_permission := 'automation.approve';
  elsif tg_table_name='automation_execution_reconciliations' then
    v_permission := 'automation.audit';
  elsif tg_table_name='workspace_snapshots' then
    v_permission := 'workspace.write';
  elsif tg_table_name='organization_members' then
    v_permission := 'team.manage';
  elsif tg_table_name='activity_events' then
    v_permission := 'activity.write';
  elsif tg_table_name='integration_connections' then
    v_permission := 'integrations.manage';
  else
    raise exception 'No member permission mapping exists for table %',tg_table_name;
  end if;

  if not public.has_org_permission(v_org,v_permission) then
    raise exception 'Member lacks required permission % for %',v_permission,tg_table_name;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists sp_member_permission_guard on public.products;
create trigger sp_member_permission_guard before insert or update or delete on public.products for each row execute function public.enforce_member_permission_on_write();

drop trigger if exists sp_member_permission_guard on public.warehouses;
create trigger sp_member_permission_guard before insert or update or delete on public.warehouses for each row execute function public.enforce_member_permission_on_write();

drop trigger if exists sp_member_permission_guard on public.stock_movements;
create trigger sp_member_permission_guard before insert on public.stock_movements for each row execute function public.enforce_member_permission_on_write();

drop trigger if exists sp_member_permission_guard on public.suppliers;
create trigger sp_member_permission_guard before insert or update or delete on public.suppliers for each row execute function public.enforce_member_permission_on_write();

drop trigger if exists sp_member_permission_guard on public.purchase_orders;
create trigger sp_member_permission_guard before insert or update or delete on public.purchase_orders for each row execute function public.enforce_member_permission_on_write();

drop trigger if exists sp_member_permission_guard on public.purchase_order_lines;
create trigger sp_member_permission_guard before insert or update or delete on public.purchase_order_lines for each row execute function public.enforce_member_permission_on_write();

drop trigger if exists sp_member_permission_guard on public.purchase_order_receipts;
create trigger sp_member_permission_guard before insert on public.purchase_order_receipts for each row execute function public.enforce_member_permission_on_write();

drop trigger if exists sp_member_permission_guard on public.sales_history;
create trigger sp_member_permission_guard before insert or update or delete on public.sales_history for each row execute function public.enforce_member_permission_on_write();

drop trigger if exists sp_member_permission_guard on public.automation_rules;
create trigger sp_member_permission_guard before insert or update or delete on public.automation_rules for each row execute function public.enforce_member_permission_on_write();

drop trigger if exists sp_member_permission_guard on public.automation_runs;
create trigger sp_member_permission_guard before insert or update or delete on public.automation_runs for each row execute function public.enforce_member_permission_on_write();

drop trigger if exists sp_member_permission_guard on public.automation_tasks;
create trigger sp_member_permission_guard before update on public.automation_tasks for each row execute function public.enforce_member_permission_on_write();

drop trigger if exists sp_member_permission_guard on public.automation_task_decisions;
create trigger sp_member_permission_guard before insert on public.automation_task_decisions for each row execute function public.enforce_member_permission_on_write();

drop trigger if exists sp_member_permission_guard on public.automation_execution_reconciliations;
create trigger sp_member_permission_guard before insert on public.automation_execution_reconciliations for each row execute function public.enforce_member_permission_on_write();

drop trigger if exists sp_member_permission_guard on public.workspace_snapshots;
create trigger sp_member_permission_guard before insert or update on public.workspace_snapshots for each row execute function public.enforce_member_permission_on_write();

drop trigger if exists sp_member_permission_guard on public.organizations;
create trigger sp_member_permission_guard before update on public.organizations for each row execute function public.enforce_member_permission_on_write();

drop trigger if exists sp_member_permission_guard on public.organization_members;
create trigger sp_member_permission_guard before update on public.organization_members for each row execute function public.enforce_member_permission_on_write();

drop trigger if exists sp_member_permission_guard on public.activity_events;
create trigger sp_member_permission_guard before insert on public.activity_events for each row execute function public.enforce_member_permission_on_write();

drop trigger if exists sp_member_permission_guard on public.integration_connections;
create trigger sp_member_permission_guard before insert or update or delete on public.integration_connections for each row execute function public.enforce_member_permission_on_write();

create or replace function public.apply_stock_movement(
  _organization_id uuid,
  _warehouse_id uuid,
  _product_id uuid,
  _movement_type text,
  _quantity_delta numeric,
  _reference text,
  _reason text,
  _idempotency_key text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  movement_id uuid;
  prior public.stock_movements%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.has_org_permission(_organization_id,'inventory.manage') then
    raise exception 'Insufficient organization permissions';
  end if;
  if _movement_type not in ('opening_balance','receipt','sale','adjustment','transfer_in','transfer_out','return','damage') then
    raise exception 'Invalid movement type';
  end if;
  if _quantity_delta is null or _quantity_delta = 0 then raise exception 'Quantity delta must be non-zero'; end if;
  if coalesce(trim(_idempotency_key),'') = '' then raise exception 'Idempotency key is required'; end if;
  if _movement_type in ('opening_balance','receipt','transfer_in','return') and _quantity_delta < 0 then
    raise exception 'This movement type requires a positive quantity';
  end if;
  if _movement_type in ('sale','transfer_out','damage') and _quantity_delta > 0 then
    raise exception 'This movement type requires a negative quantity';
  end if;

  insert into public.stock_movements(
    organization_id, warehouse_id, product_id, movement_type,
    quantity_delta, reference, reason, created_by, idempotency_key
  ) values (
    _organization_id, _warehouse_id, _product_id, _movement_type,
    _quantity_delta, _reference, _reason, auth.uid(), _idempotency_key
  )
  on conflict (organization_id, idempotency_key) do nothing
  returning id into movement_id;

  if movement_id is null then
    select * into prior from public.stock_movements
    where organization_id = _organization_id and idempotency_key = _idempotency_key;
    if prior.warehouse_id is distinct from _warehouse_id
      or prior.product_id is distinct from _product_id
      or prior.movement_type is distinct from _movement_type
      or prior.quantity_delta is distinct from _quantity_delta then
      raise exception 'Idempotency key was already used with a different payload';
    end if;
    return prior.id;
  end if;

  insert into public.inventory_balances(organization_id, warehouse_id, product_id, on_hand)
  values (_organization_id, _warehouse_id, _product_id, _quantity_delta)
  on conflict (organization_id, warehouse_id, product_id)
  do update set on_hand = public.inventory_balances.on_hand + excluded.on_hand,
                updated_at = now();

  return movement_id;
end;
$$;

create or replace function public.approve_purchase_order(_organization_id uuid, _purchase_order_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.has_org_permission(_organization_id,'purchasing.approve') then
    raise exception 'Manager approval required';
  end if;
  update public.purchase_orders
  set status = 'approved', approved_by = auth.uid(), approved_at = now(), updated_at = now()
  where organization_id = _organization_id and id = _purchase_order_id
    and status in ('draft','pending_approval')
  returning id into v_id;
  if v_id is null then raise exception 'Purchase order not found or not approvable'; end if;
  return v_id;
end;
$$;

create or replace function public.receive_purchase_order_line(
  _organization_id uuid,
  _purchase_order_line_id uuid,
  _quantity_received numeric,
  _quantity_accepted numeric,
  _reference text,
  _idempotency_key text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_warehouse_id uuid;
  v_product_id uuid;
  v_order_ref text;
  v_order_status text;
  v_ordered numeric;
  v_received_before numeric;
  v_receipt_id uuid;
  v_existing public.purchase_order_receipts%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.has_org_permission(_organization_id,'purchasing.receive') then
    raise exception 'Insufficient organization permissions';
  end if;
  if _quantity_received is null or _quantity_received <= 0
    or _quantity_accepted is null or _quantity_accepted < 0
    or _quantity_accepted > _quantity_received then
    raise exception 'Invalid received or accepted quantity';
  end if;
  if coalesce(trim(_idempotency_key),'') = '' then raise exception 'Idempotency key is required'; end if;

  select po.warehouse_id, pol.product_id, po.order_reference, po.status, pol.quantity_ordered
  into v_warehouse_id, v_product_id, v_order_ref, v_order_status, v_ordered
  from public.purchase_order_lines pol
  join public.purchase_orders po
    on po.organization_id = pol.organization_id and po.id = pol.purchase_order_id
  where pol.organization_id = _organization_id and pol.id = _purchase_order_line_id
  for update of pol;

  if not found then raise exception 'Purchase order line not found'; end if;
  if v_order_status not in ('approved','sent','partially_received') then
    raise exception 'Purchase order must be approved before receiving goods';
  end if;

  insert into public.purchase_order_receipts(
    organization_id, purchase_order_line_id, quantity_received,
    quantity_accepted, reference, created_by, idempotency_key
  ) values (
    _organization_id, _purchase_order_line_id, _quantity_received,
    _quantity_accepted, _reference, auth.uid(), _idempotency_key
  )
  on conflict (organization_id, idempotency_key) do nothing
  returning id into v_receipt_id;

  if v_receipt_id is null then
    select * into v_existing from public.purchase_order_receipts
    where organization_id = _organization_id and idempotency_key = _idempotency_key;
    if v_existing.purchase_order_line_id is distinct from _purchase_order_line_id
      or v_existing.quantity_received is distinct from _quantity_received
      or v_existing.quantity_accepted is distinct from _quantity_accepted then
      raise exception 'Idempotency key was already used with a different receipt';
    end if;
    return v_existing.id;
  end if;

  select coalesce(sum(quantity_received),0)
  into v_received_before
  from public.purchase_order_receipts
  where organization_id = _organization_id and purchase_order_line_id = _purchase_order_line_id;

  if v_received_before > v_ordered then raise exception 'Received quantity exceeds ordered quantity'; end if;

  if _quantity_accepted > 0 then
    perform public.apply_stock_movement(
      _organization_id, v_warehouse_id, v_product_id, 'receipt',
      _quantity_accepted, coalesce(_reference,v_order_ref),
      'Accepted purchase-order receipt', 'receipt:' || _idempotency_key
    );
  end if;

  update public.purchase_orders
  set status = case when exists (
    select 1
    from public.purchase_order_lines pol
    where pol.organization_id = _organization_id
      and pol.purchase_order_id = public.purchase_orders.id
      and not exists (
        select 1 from public.purchase_order_receipts r
        where r.organization_id = _organization_id
          and r.purchase_order_line_id = pol.id
        group by r.purchase_order_line_id
        having sum(r.quantity_accepted) >= pol.quantity_ordered
      )
  ) then 'partially_received' else 'completed' end,
  updated_at = now()
  where organization_id = _organization_id
    and id = (select purchase_order_id from public.purchase_order_lines where organization_id = _organization_id and id = _purchase_order_line_id);

  return v_receipt_id;
end;
$$;

create or replace function public.decide_automation_task(
  _organization_id uuid,
  _task_id uuid,
  _decision text,
  _reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_task public.automation_tasks%rowtype;
  v_status text;
  v_decision_id uuid;
begin
  if v_actor is null then raise exception 'Authentication required'; end if;
  if _decision not in ('approved','dismissed') then raise exception 'Invalid decision'; end if;
  if _reason is not null and length(_reason) > 1000 then raise exception 'Decision reason is too long'; end if;
  if not public.has_org_permission(_organization_id,'automation.approve') then
    raise exception 'Only an owner, admin or manager can approve or dismiss automation tasks';
  end if;

  select * into v_task
  from public.automation_tasks
  where organization_id = _organization_id and id = _task_id
  for update;
  if not found then raise exception 'Automation task not found'; end if;
  if v_task.status <> 'pending' then raise exception 'Only pending tasks can receive a decision'; end if;

  v_status := case when _decision = 'approved' then 'approved' else 'dismissed' end;
  update public.automation_tasks
  set status = v_status
  where organization_id = _organization_id and id = _task_id;

  insert into public.automation_task_decisions
    (organization_id, task_id, actor_id, decision, reason)
  values
    (_organization_id, _task_id, v_actor, _decision, nullif(trim(_reason), ''))
  returning id into v_decision_id;

  insert into public.activity_events
    (organization_id, actor_id, event_type, entity_type, entity_id, summary, metadata)
  values
    (_organization_id, v_actor,
     case when _decision = 'approved' then 'automation_task_approved' else 'automation_task_dismissed' end,
     'automation_task', _task_id,
     case when _decision = 'approved' then 'Automation action approved' else 'Automation recommendation dismissed' end,
     jsonb_build_object('decision_id', v_decision_id, 'task_type', v_task.task_type));

  return jsonb_build_object('ok', true, 'task_id', _task_id, 'status', v_status, 'decision_id', v_decision_id);
end;
$$;

create or replace function public.claim_automation_action_execution(
  _organization_id uuid,
  _task_id uuid,
  _actor_id uuid,
  _action_type text,
  _idempotency_key text,
  _request_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role public.organization_role;
  v_task public.automation_tasks%rowtype;
  v_subscription public.organization_subscriptions%rowtype;
  v_plan_key text := 'trial';
  v_period_start date;
  v_period_end date;
  v_limits public.automation_plan_limits%rowtype;
  v_usage public.organization_automation_usage%rowtype;
  v_execution_id uuid;
begin
  if _organization_id is null or _task_id is null or _actor_id is null then
    raise exception 'Organization, task and actor are required';
  end if;
  if _action_type <> 'send_supplier_email' then raise exception 'Unsupported action type'; end if;
  if coalesce(length(trim(_idempotency_key)), 0) = 0
     or coalesce(length(trim(_request_hash)), 0) <> 64
     or _request_hash !~ '^[a-fA-F0-9]{64}$' then
    raise exception 'A valid idempotency key and SHA-256 request hash are required';
  end if;

  perform 1 from public.organizations where id = _organization_id for update;
  if not found then raise exception 'Organization not found'; end if;

  select role into v_role from public.organization_members
  where organization_id = _organization_id and user_id = _actor_id;
  if not public.has_org_permission_for_user(_organization_id,_actor_id,'automation.run') then
    raise exception 'Actor lacks automation execution permission in this organization';
  end if;

  select * into v_subscription from public.organization_subscriptions
  where organization_id = _organization_id;
  if found then
    if v_subscription.status not in ('active','trialing') then
      raise exception 'External automation actions are unavailable while the subscription is %', v_subscription.status;
    end if;
    v_plan_key := v_subscription.plan_key;
  end if;
  select * into v_limits from public.automation_plan_limits where plan_key = v_plan_key;
  if not found then raise exception 'No automation entitlement policy is configured for plan %', v_plan_key; end if;

  v_period_start := coalesce(v_subscription.current_period_start::date, date_trunc('month', current_date)::date);
  v_period_end := coalesce(v_subscription.current_period_end::date, (v_period_start + interval '1 month')::date);
  if v_period_end <= current_date then raise exception 'The billing period has expired'; end if;

  insert into public.organization_automation_usage(organization_id, period_start, period_end)
  values (_organization_id, v_period_start, v_period_end)
  on conflict (organization_id, period_start) do nothing;
  select * into v_usage from public.organization_automation_usage
  where organization_id = _organization_id and period_start = v_period_start for update;

  select * into v_task from public.automation_tasks
  where organization_id = _organization_id and id = _task_id for update;
  if not found then raise exception 'Automation task not found'; end if;
  if v_task.task_type <> 'late_order_followup' then raise exception 'Task type is not supported by this action'; end if;
  if v_task.status <> 'approved' then raise exception 'Task is not approved or is already being processed'; end if;
  if not exists (
    select 1 from public.automation_task_decisions
    where organization_id = _organization_id and task_id = _task_id and decision = 'approved'
  ) then raise exception 'A persisted approval decision is required'; end if;

  if v_usage.external_actions_reserved + 1 > v_limits.monthly_external_actions then
    raise exception 'Monthly external-action limit reached for plan %', v_plan_key;
  end if;

  insert into public.automation_action_executions
    (organization_id, task_id, actor_id, action_type, status, idempotency_key, request_hash)
  values
    (_organization_id, _task_id, _actor_id, _action_type, 'claimed', _idempotency_key, lower(_request_hash))
  returning id into v_execution_id;

  update public.organization_automation_usage
  set external_actions_reserved = external_actions_reserved + 1, updated_at = now()
  where organization_id = _organization_id and period_start = v_period_start;

  update public.automation_tasks set status = 'in_progress'
  where organization_id = _organization_id and id = _task_id;

  return jsonb_build_object('ok', true, 'execution_id', v_execution_id, 'status', 'claimed',
    'external_actions_used', v_usage.external_actions_reserved + 1,
    'external_actions_limit', v_limits.monthly_external_actions,
    'plan_key', v_plan_key);
end;
$$;


revoke all on function public.enforce_member_permission_on_write() from public,anon,authenticated;
alter function public.enforce_member_permission_on_write() set search_path = pg_catalog, public, auth, pg_temp;

