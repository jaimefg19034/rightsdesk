-- Receiving approved purchase orders is a distinct capability from editing them.
-- Operators may receive goods without being granted purchasing.manage.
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
    if tg_op='INSERT' then
      v_permission := 'purchasing.create';
    elsif tg_op='DELETE' then
      v_permission := 'purchasing.admin';
    elsif new.status='approved' and old.status is distinct from new.status then
      v_permission := 'purchasing.approve';
    elsif tg_op='UPDATE'
      and old.status in ('approved','sent','partially_received')
      and new.status in ('partially_received','completed')
      and old.status is distinct from new.status then
      v_permission := 'purchasing.receive';
    else
      v_permission := 'purchasing.manage';
    end if;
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
    else
      v_permission := 'automation.run';
    end if;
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

revoke all on function public.enforce_member_permission_on_write() from public,anon,authenticated;
alter function public.enforce_member_permission_on_write()
  set search_path = pg_catalog, public, auth, pg_temp;
