-- Store third-party credentials as application-encrypted ciphertext.
-- The encryption key lives only in Supabase Edge Function secrets.
create table public.integration_credentials (
  organization_id uuid not null,
  connection_id uuid not null,
  secret_ciphertext text not null,
  key_version integer not null default 1 check (key_version > 0),
  updated_at timestamptz not null default now(),
  primary key (organization_id, connection_id),
  foreign key (organization_id, connection_id)
    references public.integration_connections(organization_id, id) on delete cascade
);
alter table public.integration_credentials enable row level security;
revoke all on public.integration_credentials from anon, authenticated;
grant all on public.integration_credentials to service_role;
comment on table public.integration_credentials is
  'Application-encrypted third-party credentials. Access only through trusted Edge Functions; never expose ciphertext or plaintext to browser clients.';
comment on column public.integration_connections.secret_reference is
  'Non-secret pointer to integration_credentials; never store raw credentials here.';
