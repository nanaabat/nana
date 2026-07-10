-- Run on esi-test AND esi-dev/main. Paste the FULL result row from each here.
-- One row, many booleans — easy to spot any false on main.

select
  current_database() as db,
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r') as table_count,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public') as function_count,
  to_regclass('public.projects') is not null as projects,
  to_regclass('public.states') is not null as states,
  to_regclass('public.state_files') is not null as state_files,
  to_regclass('public.project_collaborators') is not null as project_collaborators,
  to_regclass('public.project_settings') is not null as project_settings,
  to_regclass('public.ooo_events') is not null as ooo_events,
  to_regclass('public.ooo_vault_links') is not null as ooo_vault_links,
  to_regclass('public.ooo_moments') is not null as ooo_moments,
  to_regclass('public.ooo_timeline_lanes') is not null as ooo_timeline_lanes,
  to_regclass('public.ooo_constraints') is not null as ooo_constraints,
  to_regclass('public.ooo_outcomes') is not null as ooo_outcomes,
  to_regclass('public.pull_requests') is not null as pull_requests,
  to_regclass('public.cas_objects') is not null as cas_objects,
  to_regclass('public.user_ooo_entitlements') is not null as user_ooo_entitlements,
  to_regclass('public.esi_profiles') is not null as esi_profiles,
  to_regclass('public.esi_profile_moments') is not null as esi_profile_moments,
  to_regclass('public.merge_requests') is not null as merge_requests,
  to_regclass('public.provenance_events') is not null as provenance_events,
  to_regclass('public.waitlist_signups') is not null as waitlist_signups,
  to_regclass('public.beta_code_requests') is not null as beta_code_requests,
  to_regprocedure('public.user_can_access_project_ooo(uuid)') is not null as fn_access_ooo,
  to_regprocedure('public.user_can_insert_ooo_event(uuid)') is not null as fn_insert_ooo,
  to_regprocedure('public.set_updated_at()') is not null as fn_set_updated_at,
  to_regprocedure('public.toggle_project_star(uuid)') is not null as fn_toggle_star,
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'ooo_events' and column_name = 'client_event_id'
  ) as col_client_event_id,
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'states' and column_name = 'ooo_version'
  ) as col_ooo_version,
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'states' and column_name = 'branch_name'
  ) as col_branch_name,
  -- Exact fingerprints (copy full cell, not truncated preview)
  (select string_agg(c.relname, ',' order by c.relname)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r') as tables_fp,
  (select string_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', ','
                     order by p.proname, pg_get_function_identity_arguments(p.oid))
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public') as functions_fp;
