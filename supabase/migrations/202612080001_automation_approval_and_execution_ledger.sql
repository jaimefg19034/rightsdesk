-- STOCKPULSE controlled automation decisions and execution ledger.
-- automation_tasks has a global UUID primary key, but these ledgers deliberately
-- use organization-scoped composite foreign keys to prevent cross-tenant links.
-- Add the referenced candidate key before creating those foreign keys.
alter table public.automation_tasks
  add constraint automation_tasks_organization_id_id_key unique (organization_id, id);

-- Additive migration: the browser can read audit history but cannot directly
-- mutate automation task state or write execution records.
create table public.automation_task_decisions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid not null,
  actor_id uuid not null references auth.users(id),
  decision text not null check (decision in ('approved','dismissed')),
  reason text check (reason is null or length(reason) <= 1000),
  created_at timestamptz not null default now(),
  foreign key (organization_id, task_id)
    references public.automation_tasks(organization_id, id) on delete cascade,
  unique (organization_id, task_id)
);
create index automation_task_decisions_org_date_idx
  on public.automation_task_decisions(organization_id, created_at desc);

create table public.automation_action_executions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid not null,
  actor_id uuid not null references auth.users(id),
  action_type text not null,
  status text not null check (status in ('claimed','succeeded','failed','unknown')),
  idempotency_key text not null,
  request_hash text not null,
  provider_reference text,
  error_summary text,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  foreign key (organization_id, task_id)
    references public.automation_tasks(organization_id, id) on delete cascade,
  unique (organization_id, idempotency_key)
);
create index automation_action_executions_org_date_idx
  on public.automation_action_executions(organization_id, started_at desc);
create index automation_action_executions_task_idx
  on public.automation_action_executions(organization_id, task_id, started_at desc);

alter table public.automation_task_decisions enable row level security;
alter table public.automation_action_executions enable row level security;
revoke all on public.automation_task_decisions, public.automation_action_executions from anon, authenticated;
grant select on public.automation_task_decisions, public.automation_action_executions to authenticated;

create policy "managers can read automation task decisions"
on public.automation_task_decisions for select to authenticated
using (public.has_org_role(organization_id, array['owner','admin','manager']::public.organization_role[]));
create policy "managers can read automation action executions"
on public.automation_action_executions for select to authenticated
using (public.has_org_role(organization_id, array['owner','admin','manager']::public.organization_role[]));

-- All client-side task state changes must pass through this audited transition.
-- Service-role Edge Functions remain able to create and execute automation tasks.
revoke insert, update, delete on public.automation_tasks from authenticated;
grant select on public.automation_tasks to authenticated;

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
  if not public.has_org_role(_organization_id, array['owner','admin','manager']::public.organization_role[]) then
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

revoke all on function public.decide_automation_task(uuid, uuid, text, text) from public;
grant execute on function public.decide_automation_task(uuid, uuid, text, text) to authenticated;
