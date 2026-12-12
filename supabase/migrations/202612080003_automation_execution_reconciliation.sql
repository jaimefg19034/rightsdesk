-- Audited manual reconciliation for ambiguous or interrupted provider executions.
-- Reconciliation records are append-only and never trigger another provider request.
create table public.automation_execution_reconciliations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  execution_id uuid not null unique references public.automation_action_executions(id) on delete cascade,
  actor_id uuid not null references auth.users(id),
  prior_status text not null check (prior_status in ('claimed','unknown')),
  outcome text not null check (outcome in ('confirmed_sent','confirmed_not_sent')),
  evidence text not null check (length(trim(evidence)) between 20 and 1000),
  provider_reference text check (provider_reference is null or length(provider_reference) <= 255),
  created_at timestamptz not null default now()
);
create index automation_execution_reconciliations_org_date_idx
  on public.automation_execution_reconciliations(organization_id, created_at desc);

alter table public.automation_execution_reconciliations enable row level security;
revoke all on public.automation_execution_reconciliations from anon, authenticated;
grant select on public.automation_execution_reconciliations to authenticated;
create policy "managers can read execution reconciliations"
on public.automation_execution_reconciliations for select to authenticated
using (public.has_org_role(organization_id, array['owner','admin','manager']::public.organization_role[]));

create or replace function public.reconcile_automation_action_execution(
  _organization_id uuid,
  _execution_id uuid,
  _outcome text,
  _evidence text,
  _provider_reference text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_execution public.automation_action_executions%rowtype;
  v_task public.automation_tasks%rowtype;
  v_next_status text;
  v_next_task_status text;
  v_reconciliation_id uuid;
begin
  if v_actor is null then raise exception 'Authentication required'; end if;
  if not public.has_org_role(_organization_id, array['owner','admin']::public.organization_role[]) then
    raise exception 'Only an owner or admin can reconcile an external execution';
  end if;
  if _outcome not in ('confirmed_sent','confirmed_not_sent') then
    raise exception 'Invalid reconciliation outcome';
  end if;
  if _evidence is null or length(trim(_evidence)) < 20 or length(_evidence) > 1000 then
    raise exception 'Reconciliation evidence must contain between 20 and 1000 characters';
  end if;
  if _provider_reference is not null and length(_provider_reference) > 255 then
    raise exception 'Provider reference is too long';
  end if;
  if _outcome = 'confirmed_sent' and coalesce(length(trim(_provider_reference)), 0) = 0 then
    raise exception 'A provider reference is required to confirm delivery';
  end if;

  select * into v_execution
  from public.automation_action_executions
  where organization_id = _organization_id and id = _execution_id
  for update;
  if not found then raise exception 'Execution not found'; end if;
  if v_execution.action_type <> 'send_supplier_email' then
    raise exception 'This reconciliation procedure does not support the action type';
  end if;
  if v_execution.status not in ('claimed','unknown') then
    raise exception 'Only claimed or unknown executions can be reconciled';
  end if;
  -- A claimed request may still be in flight. Require a conservative grace
  -- period before an admin can classify an interrupted claim as an outcome.
  if v_execution.status = 'claimed' and v_execution.started_at > now() - interval '10 minutes' then
    raise exception 'Execution is too recent to reconcile; wait at least 10 minutes and verify the provider first';
  end if;

  select * into v_task
  from public.automation_tasks
  where organization_id = _organization_id and id = v_execution.task_id
  for update;
  if not found then raise exception 'Related automation task not found'; end if;
  if v_task.status <> 'in_progress' then
    raise exception 'The related task is not in progress; manual investigation is required';
  end if;

  v_next_status := case when _outcome = 'confirmed_sent' then 'succeeded' else 'failed' end;
  v_next_task_status := case when _outcome = 'confirmed_sent' then 'completed' else 'failed' end;

  insert into public.automation_execution_reconciliations
    (organization_id, execution_id, actor_id, prior_status, outcome, evidence, provider_reference)
  values
    (_organization_id, _execution_id, v_actor, v_execution.status, _outcome,
     trim(_evidence), nullif(trim(_provider_reference), ''))
  returning id into v_reconciliation_id;

  update public.automation_action_executions
  set status = v_next_status,
      provider_reference = coalesce(nullif(trim(_provider_reference), ''), provider_reference),
      error_summary = case when _outcome = 'confirmed_not_sent' then left(trim(_evidence), 1000) else null end,
      finished_at = now()
  where id = _execution_id and organization_id = _organization_id;

  update public.automation_tasks
  set status = v_next_task_status,
      completed_at = case when _outcome = 'confirmed_sent' then now() else completed_at end
  where id = v_execution.task_id and organization_id = _organization_id;

  insert into public.activity_events
    (organization_id, actor_id, event_type, entity_type, entity_id, summary, metadata)
  values
    (_organization_id, v_actor,
     case when _outcome = 'confirmed_sent' then 'automation_execution_reconciled_sent' else 'automation_execution_reconciled_not_sent' end,
     'automation_task', v_execution.task_id,
     case when _outcome = 'confirmed_sent' then 'Ambiguous supplier email execution confirmed as sent' else 'Ambiguous supplier email execution confirmed as not sent' end,
     jsonb_build_object(
       'execution_id', _execution_id,
       'reconciliation_id', v_reconciliation_id,
       'outcome', _outcome,
       'provider_reference', nullif(trim(_provider_reference), ''),
       'evidence', trim(_evidence)
     ));

  return jsonb_build_object(
    'ok', true,
    'execution_id', _execution_id,
    'reconciliation_id', v_reconciliation_id,
    'execution_status', v_next_status,
    'task_status', v_next_task_status
  );
end;
$$;

revoke all on function public.reconcile_automation_action_execution(uuid, uuid, text, text, text) from public, anon;
grant execute on function public.reconcile_automation_action_execution(uuid, uuid, text, text, text) to authenticated;
