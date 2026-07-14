-- Account host-model push + chronicle lens column.
-- 1) Publish user_preferences for Supabase Realtime (Web/Desk subscribe to ooo_host_model_id changes).
-- 2) Add nullable ooo_events.host_model_id (product lens attribution); backfill from payload jsonb.

-- Realtime: own-row RLS already restricts reads to auth.uid() = user_id.
-- Skip cleanly when user_preferences is not on this DB yet (older projects).
do $$
begin
  if to_regclass('public.user_preferences') is null then
    return;
  end if;
  alter table public.user_preferences replica identity full;
exception
  when undefined_table then null;
end $$;

do $$
begin
  if to_regclass('public.user_preferences') is null then
    return;
  end if;
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'user_preferences'
  ) then
    alter publication supabase_realtime add table public.user_preferences;
  end if;
exception
  when undefined_table then
    null;
  when undefined_object then
    -- Local/dev without supabase_realtime publication - skip.
    null;
  when duplicate_object then
    null;
end $$;

alter table public.ooo_events
  add column if not exists host_model_id text null;

comment on column public.ooo_events.host_model_id is
  'Active OOO host model id (Echo/ORWD/Mist/Inum combo) at event capture; also mirrored in payload.host_model_id.';

create index if not exists idx_ooo_events_project_host_model
  on public.ooo_events (project_id, host_model_id)
  where host_model_id is not null;

-- Best-effort backfill from existing jsonb stamps.
update public.ooo_events
set host_model_id = nullif(trim(payload->>'host_model_id'), '')
where host_model_id is null
  and payload ? 'host_model_id'
  and nullif(trim(payload->>'host_model_id'), '') is not null;
