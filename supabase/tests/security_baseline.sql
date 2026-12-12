begin;

select plan(14);

select ok(
  not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef
      and has_function_privilege('anon', p.oid, 'EXECUTE')
  ),
  'No public SECURITY DEFINER function is executable by anon'
);

select ok(
  not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef
      and not coalesce(p.proconfig @> array['search_path=pg_catalog, public, auth, pg_temp'], false)
  ),
  'Every public SECURITY DEFINER function has a pinned safe search_path'
);

select ok(
  not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef
      and has_function_privilege('authenticated', p.oid, 'EXECUTE')
      and position('auth.uid()' in pg_get_functiondef(p.oid)) = 0
  ),
  'Every authenticated-executable SECURITY DEFINER RPC checks the caller identity'
);

select is(
  (select count(*)::integer from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef),
  26,
  'The current public SECURITY DEFINER inventory contains 26 functions'
);

select is(
  (select count(*)::integer from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef and has_function_privilege('authenticated', p.oid, 'EXECUTE')),
  19,
  'Exactly 19 SECURITY DEFINER RPCs are exposed to authenticated users'
);

select is(
  (select count(*)::integer from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef and not has_function_privilege('authenticated', p.oid, 'EXECUTE')),
  7,
  'Seven SECURITY DEFINER functions remain service-role or trigger-only'
);

select is(
  (select count(*)::integer from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'),
  27,
  'The current public schema contains 27 base tables'
);

select ok(
  not exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and not c.relrowsecurity
  ),
  'RLS is enabled on every public base table'
);

select is(
  (select count(distinct table_name)::integer from information_schema.role_table_grants where table_schema = 'public' and grantee = 'authenticated'),
  21,
  'Authenticated has explicit Data API grants on the 21 application tables'
);

select ok(
  not exists (
    select 1 from information_schema.role_table_grants
    where table_schema = 'public' and grantee = 'anon'
  ),
  'anon has no direct grants on public tables'
);

select is(
  (select count(*)::integer
   from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and c.relkind = 'r'
     and not has_table_privilege('authenticated', c.oid, 'SELECT')),
  6,
  'Six internal control-plane tables are not directly readable by authenticated'
);

select ok(
  not has_function_privilege('anon', 'public.receive_purchase_order_line(uuid,uuid,numeric,numeric,text,text)', 'EXECUTE'),
  'anon cannot execute the purchase receipt RPC'
);

select ok(
  has_function_privilege('authenticated', 'public.receive_purchase_order_line(uuid,uuid,numeric,numeric,text,text)', 'EXECUTE'),
  'authenticated callers use the guarded purchase receipt RPC'
);

select ok(
  not has_table_privilege('authenticated', 'public.purchase_order_receipts', 'INSERT')
    and not has_table_privilege('authenticated', 'public.purchase_order_receipts', 'UPDATE')
    and not has_table_privilege('authenticated', 'public.purchase_order_receipts', 'DELETE'),
  'authenticated users cannot bypass the receipt RPC with direct table writes'
);

select finish();

rollback;
