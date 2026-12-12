-- Enforce organization seat allowances during the server-side invitation flow.
alter table public.automation_plan_limits
  add column if not exists max_members integer not null default 1 check (max_members > 0);

update public.automation_plan_limits set max_members = case plan_key
  when 'trial' then 2
  when 'starter' then 3
  when 'growth' then 10
  when 'scale' then 30
  else max_members
end;

create table public.organization_member_seat_reservations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null check (email = lower(trim(email)) and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  created_at timestamptz not null default now(),
  unique (organization_id, email)
);
create index organization_member_seat_reservations_active_idx
  on public.organization_member_seat_reservations(organization_id, created_at desc);

alter table public.organization_member_seat_reservations enable row level security;
revoke all on public.organization_member_seat_reservations from anon, authenticated;

create or replace function public.reserve_organization_member_seat(
  _organization_id uuid,
  _email text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_subscription public.organization_subscriptions%rowtype;
  v_plan_key text := 'trial';
  v_status text := 'trialing';
  v_limit integer;
  v_member_count integer;
  v_pending_count integer;
  v_reservation public.organization_member_seat_reservations%rowtype;
  v_email text := lower(trim(coalesce(_email,'')));
begin
  if _organization_id is null or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Organization and valid email are required';
  end if;
  perform 1 from public.organizations where id = _organization_id for update;
  if not found then raise exception 'Organization not found'; end if;

  select * into v_subscription from public.organization_subscriptions
  where organization_id = _organization_id;
  if found then
    v_plan_key := v_subscription.plan_key;
    v_status := v_subscription.status;
    if v_status not in ('active','trialing') then
      raise exception 'Invitations are unavailable while the subscription is %', v_status;
    end if;
  end if;

  select max_members into v_limit from public.automation_plan_limits where plan_key = v_plan_key;
  if v_limit is null then raise exception 'No seat allowance is configured for plan %', v_plan_key; end if;

  if exists (
    select 1 from auth.users u
    join public.organization_members m on m.user_id = u.id
    where m.organization_id = _organization_id and lower(u.email) = v_email
  ) then
    select count(*)::integer into v_member_count from public.organization_members
    where organization_id = _organization_id;
    return jsonb_build_object('ok', true, 'already_member', true,
      'members_used', v_member_count, 'members_limit', v_limit);
  end if;

  delete from public.organization_member_seat_reservations
  where organization_id = _organization_id and created_at < now() - interval '30 minutes';

  select * into v_reservation from public.organization_member_seat_reservations
  where organization_id = _organization_id and email = v_email;
  if found then
    raise exception 'An invitation for this email is already in progress';
  end if;

  select count(*)::integer into v_member_count from public.organization_members
  where organization_id = _organization_id;
  select count(*)::integer into v_pending_count from public.organization_member_seat_reservations
  where organization_id = _organization_id and created_at >= now() - interval '30 minutes';

  if v_member_count + v_pending_count >= v_limit then
    raise exception 'Organization member limit reached for plan % (% seats)', v_plan_key, v_limit;
  end if;

  insert into public.organization_member_seat_reservations(organization_id, email)
  values (_organization_id, v_email)
  returning * into v_reservation;

  return jsonb_build_object('ok', true, 'already_reserved', false,
    'reservation_id', v_reservation.id, 'members_used', v_member_count,
    'pending_invitations', v_pending_count + 1, 'members_limit', v_limit,
    'plan_key', v_plan_key);
end;
$$;

create or replace function public.release_organization_member_seat(
  _organization_id uuid,
  _reservation_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_deleted integer;
begin
  if _organization_id is null or _reservation_id is null then return false; end if;
  delete from public.organization_member_seat_reservations
  where organization_id = _organization_id and id = _reservation_id;
  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;

create or replace function public.get_organization_seat_usage(_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_subscription public.organization_subscriptions%rowtype;
  v_plan_key text := 'trial';
  v_limit integer;
  v_members integer;
  v_pending integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.is_org_member(_organization_id) then raise exception 'Organization membership required'; end if;

  select * into v_subscription from public.organization_subscriptions
  where organization_id = _organization_id;
  if found then
    v_plan_key := v_subscription.plan_key;
    if v_subscription.status not in ('active','trialing') then
      raise exception 'Seat management is unavailable while subscription is %', v_subscription.status;
    end if;
  end if;
  select max_members into v_limit from public.automation_plan_limits where plan_key = v_plan_key;
  if v_limit is null then raise exception 'No seat allowance is configured for plan %', v_plan_key; end if;
  select count(*)::integer into v_members from public.organization_members where organization_id = _organization_id;
  select count(*)::integer into v_pending from public.organization_member_seat_reservations
  where organization_id = _organization_id and created_at >= now() - interval '30 minutes';

  return jsonb_build_object('plan_key',v_plan_key,'members_used',v_members,
    'pending_invitations',v_pending,'members_limit',v_limit,
    'available_seats',greatest(0,v_limit-v_members-v_pending));
end;
$$;

revoke all on function public.reserve_organization_member_seat(uuid,text) from public, anon, authenticated;
grant execute on function public.reserve_organization_member_seat(uuid,text) to service_role;
revoke all on function public.release_organization_member_seat(uuid,uuid) from public, anon, authenticated;
grant execute on function public.release_organization_member_seat(uuid,uuid) to service_role;
revoke all on function public.get_organization_seat_usage(uuid) from public, anon;
grant execute on function public.get_organization_seat_usage(uuid) to authenticated;
