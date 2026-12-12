-- Server-authoritative automation entitlements and monthly usage reservations.
-- Initial caps are internal defaults for product validation, not published commercial promises.
create table public.automation_plan_limits (
  plan_key text primary key check (plan_key in ('trial','starter','growth','scale')),
  monthly_automation_runs integer not null check (monthly_automation_runs > 0),
  monthly_generated_tasks integer not null check (monthly_generated_tasks > 0),
  max_tasks_per_run integer not null check (max_tasks_per_run > 0),
  monthly_external_actions integer not null check (monthly_external_actions > 0),
  updated_at timestamptz not null default now()
);

insert into public.automation_plan_limits
  (plan_key, monthly_automation_runs, monthly_generated_tasks, max_tasks_per_run, monthly_external_actions)
values
  ('trial',   25,   100,   25,    5),
  ('starter', 250,  1500,  100,   100),
  ('growth',  1500, 10000, 500,   1000),
  ('scale',   10000,100000,5000, 10000)
on conflict (plan_key) do nothing;

create table public.organization_automation_usage (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  period_start date not null,
  period_end date not null,
  automation_runs_reserved integer not null default 0 check (automation_runs_reserved >= 0),
  generated_tasks_reserved integer not null default 0 check (generated_tasks_reserved >= 0),
  external_actions_reserved integer not null default 0 check (external_actions_reserved >= 0),
  updated_at timestamptz not null default now(),
  primary key (organization_id, period_start),
  check (period_end > period_start)
);

create table public.automation_usage_reservations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  run_id uuid not null,
  period_start date not null,
  task_count integer not null check (task_count >= 0),
  created_at timestamptz not null default now(),
  foreign key (organization_id, run_id)
    references public.automation_runs(organization_id, id) on delete cascade,
  foreign key (organization_id, period_start)
    references public.organization_automation_usage(organization_id, period_start) on delete cascade,
  unique (organization_id, run_id)
);
create index automation_usage_reservations_period_idx
  on public.automation_usage_reservations(organization_id, period_start, created_at desc);

alter table public.automation_plan_limits enable row level security;
alter table public.organization_automation_usage enable row level security;
alter table public.automation_usage_reservations enable row level security;
revoke all on public.automation_plan_limits, public.organization_automation_usage,
  public.automation_usage_reservations from anon, authenticated;

-- Reserve a run and its candidate task volume atomically. The organization row
-- serializes competing scheduler requests so parallel runs cannot overspend.
create or replace function public.reserve_automation_run_usage(
  _organization_id uuid,
  _run_id uuid,
  _task_count integer
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_subscription public.organization_subscriptions%rowtype;
  v_plan_key text := 'trial';
  v_period_start date;
  v_period_end date;
  v_limits public.automation_plan_limits%rowtype;
  v_usage public.organization_automation_usage%rowtype;
  v_existing public.automation_usage_reservations%rowtype;
begin
  if _organization_id is null or _run_id is null or _task_count is null or _task_count < 0 then
    raise exception 'Organization, run and non-negative task count are required';
  end if;
  perform 1 from public.organizations where id = _organization_id for update;
  if not found then raise exception 'Organization not found'; end if;

  select * into v_subscription
  from public.organization_subscriptions
  where organization_id = _organization_id;
  if found then
    if v_subscription.status not in ('active','trialing') then
      raise exception 'Automation is unavailable while the subscription is %', v_subscription.status;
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

  select * into v_existing from public.automation_usage_reservations
  where organization_id = _organization_id and run_id = _run_id;
  if found then
    -- A retry may discover fewer candidates after a previous successful insert,
    -- but it must never expand a previously reserved run's task volume.
    if _task_count > v_existing.task_count then
      raise exception 'A retry cannot increase the task volume of an existing usage reservation';
    end if;
    return jsonb_build_object('ok', true, 'already_reserved', true,
      'runs_used', v_usage.automation_runs_reserved,
      'tasks_used', v_usage.generated_tasks_reserved);
  end if;

  if v_usage.automation_runs_reserved + 1 > v_limits.monthly_automation_runs then
    raise exception 'Monthly automation run limit reached for plan %', v_plan_key;
  end if;
  if _task_count > v_limits.max_tasks_per_run then
    raise exception 'This run exceeds the per-run task limit for plan %', v_plan_key;
  end if;
  if v_usage.generated_tasks_reserved + _task_count > v_limits.monthly_generated_tasks then
    raise exception 'Monthly generated-task limit reached for plan %', v_plan_key;
  end if;

  insert into public.automation_usage_reservations(organization_id, run_id, period_start, task_count)
  values (_organization_id, _run_id, v_period_start, _task_count);
  update public.organization_automation_usage
  set automation_runs_reserved = automation_runs_reserved + 1,
      generated_tasks_reserved = generated_tasks_reserved + _task_count,
      updated_at = now()
  where organization_id = _organization_id and period_start = v_period_start;

  return jsonb_build_object('ok', true, 'already_reserved', false,
    'plan_key', v_plan_key,
    'runs_used', v_usage.automation_runs_reserved + 1,
    'runs_limit', v_limits.monthly_automation_runs,
    'tasks_used', v_usage.generated_tasks_reserved + _task_count,
    'tasks_limit', v_limits.monthly_generated_tasks,
    'max_tasks_per_run', v_limits.max_tasks_per_run,
    'period_start', v_period_start,
    'period_end', v_period_end);
end;
$$;

-- Replace the previous atomic claim to enforce the monthly external-action cap
-- in the same transaction that locks the organization/task and creates the claim.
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
  if not found or v_role not in ('owner','admin','manager','operator') then
    raise exception 'Actor lacks execution permission in this organization';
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

revoke all on function public.reserve_automation_run_usage(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.reserve_automation_run_usage(uuid, uuid, integer) to service_role;
revoke all on function public.claim_automation_action_execution(uuid, uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.claim_automation_action_execution(uuid, uuid, uuid, text, text, text) to service_role;
