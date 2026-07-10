-- Schema parity inventory — run on BOTH esi-test AND esi-dev/main, then compare.
-- Expected: same tables, functions, and key columns on both projects.
-- Paste Results into a sheet / side-by-side tabs.

-- 1) Public tables
select
  'table' as kind,
  c.relname as name,
  null::text as detail
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
order by c.relname;

-- 2) Public functions (name + arg types)
select
  'function' as kind,
  p.proname as name,
  pg_get_function_identity_arguments(p.oid) as detail
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
order by p.proname, detail;

-- 3) Expected OOO / collab objects (single-row checklist)
select
  to_regclass('public.projects') is not null as projects,
  to_regclass('public.states') is not null as states,
  to_regclass('public.project_collaborators') is not null as project_collaborators,
  to_regclass('public.ooo_events') is not null as ooo_events,
  to_regclass('public.ooo_vault_links') is not null as ooo_vault_links,
  to_regclass('public.ooo_moments') is not null as ooo_moments,
  to_regclass('public.ooo_timeline_lanes') is not null as ooo_timeline_lanes,
  to_regclass('public.ooo_constraints') is not null as ooo_constraints,
  to_regclass('public.pull_requests') is not null as pull_requests,
  to_regclass('public.user_ooo_entitlements') is not null as user_ooo_entitlements,
  to_regclass('public.cas_objects') is not null as cas_objects,
  to_regclass('public.esi_profiles') is not null as esi_profiles,
  to_regprocedure('public.user_can_access_project_ooo(uuid)') is not null as fn_user_can_access_project_ooo,
  to_regprocedure('public.user_can_insert_ooo_event(uuid)') is not null as fn_user_can_insert_ooo_event,
  to_regprocedure('public.set_updated_at()') is not null as fn_set_updated_at,
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'ooo_events' and column_name = 'client_event_id'
  ) as ooo_events_client_event_id,
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'states' and column_name = 'ooo_version'
  ) as states_ooo_version,
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'states' and column_name = 'branch_name'
  ) as states_branch_name;

-- 4) Compact fingerprint: sorted table list as one string (easy copy/compare)
select string_agg(c.relname, ',' order by c.relname) as public_tables_fingerprint
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r';

-- 5) Compact fingerprint: functions
select string_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', ',' order by p.proname, pg_get_function_identity_arguments(p.oid)) as public_functions_fingerprint
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public';
