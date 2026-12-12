-- Read-only organization usage summary for the billing and automation control panel.
create or replace function public.get_automation_usage_summary(_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_subscription public.organization_subscriptions%rowtype;
  v_plan_key text := 'trial';
  v_status text := 'trial';
  v_period_start date;
  v_period_end date;
  v_limits public.automation_plan_limits%rowtype;
  v_usage public.organization_automation_usage%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.is_org_member(_organization_id) then
    raise exception 'Organization membership required';
  end if;

  select * into v_subscription from public.organization_subscriptions
  where organization_id = _organization_id;
  if found then
    v_plan_key := v_subscription.plan_key;
    v_status := v_subscription.status;
  end if;

  select * into v_limits from public.automation_plan_limits where plan_key = v_plan_key;
  if not found then raise exception 'No automation entitlement policy is configured for plan %', v_plan_key; end if;

  v_period_start := coalesce(v_subscription.current_period_start::date, date_trunc('month', current_date)::date);
  v_period_end := coalesce(v_subscription.current_period_end::date, (v_period_start + interval '1 month')::date);
  select * into v_usage from public.organization_automation_usage
  where organization_id = _organization_id and period_start = v_period_start;

  return jsonb_build_object(
    'plan_key', v_plan_key,
    'subscription_status', v_status,
    'automation_enabled', v_status in ('active','trialing'),
    'period_start', v_period_start,
    'period_end', v_period_end,
    'limits', jsonb_build_object(
      'monthly_automation_runs', v_limits.monthly_automation_runs,
      'monthly_generated_tasks', v_limits.monthly_generated_tasks,
      'max_tasks_per_run', v_limits.max_tasks_per_run,
      'monthly_external_actions', v_limits.monthly_external_actions
    ),
    'usage', jsonb_build_object(
      'automation_runs_reserved', coalesce(v_usage.automation_runs_reserved, 0),
      'generated_tasks_reserved', coalesce(v_usage.generated_tasks_reserved, 0),
      'external_actions_reserved', coalesce(v_usage.external_actions_reserved, 0)
    )
  );
end;
$$;

revoke all on function public.get_automation_usage_summary(uuid) from public, anon;
grant execute on function public.get_automation_usage_summary(uuid) to authenticated;
