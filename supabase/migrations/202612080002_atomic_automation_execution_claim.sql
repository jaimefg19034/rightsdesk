-- Atomically reserve the idempotency key and move an approved task to in_progress.
-- The Edge Function validates the caller's bearer token and organization membership
-- before invoking this service-role-only RPC.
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
  v_execution_id uuid;
begin
  if _organization_id is null or _task_id is null or _actor_id is null then
    raise exception 'Organization, task and actor are required';
  end if;
  if _action_type <> 'send_supplier_email' then
    raise exception 'Unsupported action type';
  end if;
  if coalesce(length(trim(_idempotency_key)), 0) = 0
     or coalesce(length(trim(_request_hash)), 0) <> 64
     or _request_hash !~ '^[a-fA-F0-9]{64}$' then
    raise exception 'A valid idempotency key and SHA-256 request hash are required';
  end if;

  select role into v_role
  from public.organization_members
  where organization_id = _organization_id and user_id = _actor_id;
  if not found or v_role not in ('owner','admin','manager','operator') then
    raise exception 'Actor lacks execution permission in this organization';
  end if;

  select * into v_task
  from public.automation_tasks
  where organization_id = _organization_id and id = _task_id
  for update;
  if not found then raise exception 'Automation task not found'; end if;
  if v_task.task_type <> 'late_order_followup' then
    raise exception 'Task type is not supported by this action';
  end if;
  if v_task.status <> 'approved' then
    raise exception 'Task is not approved or is already being processed';
  end if;
  if not exists (
    select 1 from public.automation_task_decisions
    where organization_id = _organization_id and task_id = _task_id and decision = 'approved'
  ) then
    raise exception 'A persisted approval decision is required';
  end if;

  insert into public.automation_action_executions
    (organization_id, task_id, actor_id, action_type, status, idempotency_key, request_hash)
  values
    (_organization_id, _task_id, _actor_id, _action_type, 'claimed', _idempotency_key, lower(_request_hash))
  returning id into v_execution_id;

  update public.automation_tasks
  set status = 'in_progress'
  where organization_id = _organization_id and id = _task_id;

  return jsonb_build_object('ok', true, 'execution_id', v_execution_id, 'status', 'claimed');
end;
$$;

revoke all on function public.claim_automation_action_execution(uuid, uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.claim_automation_action_execution(uuid, uuid, uuid, text, text, text) to service_role;
