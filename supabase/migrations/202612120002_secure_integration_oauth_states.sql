-- One-time OAuth state storage for external integration authorization.
create table if not exists public.integration_oauth_states (
  state_hash text primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  metadata jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists integration_oauth_states_expiry_idx
  on public.integration_oauth_states(expires_at);
alter table public.integration_oauth_states enable row level security;
revoke all on public.integration_oauth_states from anon, authenticated;
grant all on public.integration_oauth_states to service_role;
comment on table public.integration_oauth_states is 'Short-lived, single-use OAuth state records. Accessible only to trusted Edge Functions.';
