-- Catch-up for esi-dev / main (PRODUCTION) so scripts that already work on esi-test succeed.
-- Safe / idempotent: create if not exists, drop+recreate policies, add column if not exists.
-- Order matches what esi-test already has:
--   0) project_collaborators (missing on main — blocked ACL helpers)
--   1) ooo_events table
--   2) constraint/review columns on ooo_events
--   3) user_can_access_project_ooo (+ insert helper) + non-recursive RLS
--   4) client_event_id for Rhino history dedupe
--   5) Mist collaborator ACL on vault links / lanes / moments
--
-- Prerequisites already expected on main (from earlier OOO connect):
--   public.projects, public.states,
--   public.ooo_vault_links, public.ooo_timeline_lanes, public.ooo_moments

-- =============================================================================
-- 0) project_collaborators (20260331173000 table + 20260331191500 non-recursive read)
-- =============================================================================
create table if not exists public.project_collaborators (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('maintainer', 'reviewer', 'contributor', 'viewer')),
  invited_by uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, user_id)
);

create index if not exists idx_project_collaborators_project_role
  on public.project_collaborators(project_id, role, updated_at desc);

alter table public.project_collaborators enable row level security;

drop policy if exists "Owners can manage collaborators" on public.project_collaborators;
create policy "Owners can manage collaborators"
  on public.project_collaborators for all
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  );

-- =============================================================================
-- 1) ooo_events backbone (20260331190000)
-- =============================================================================
create table if not exists public.ooo_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  state_id uuid null references public.states(id) on delete set null,
  parent_event_id uuid null references public.ooo_events(id) on delete set null,
  event_kind text not null check (
    event_kind in (
      'intent',
      'action',
      'artifact',
      'review',
      'decision',
      'merge',
      'replay_marker',
      'agent_task'
    )
  ),
  event_name text not null,
  lane_key text null check (lane_key is null or lane_key in ('model','drawings','presentation','other')),
  branch_name text null,
  source_tool text null,
  source_tool_version text null,
  adapter_version text null,
  actor_user_id uuid null references auth.users(id) on delete set null,
  actor_type text not null default 'human' check (actor_type in ('human','system','agent')),
  intent text null,
  payload jsonb not null default '{}'::jsonb,
  happened_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_ooo_events_project_happened on public.ooo_events(project_id, happened_at desc);
create index if not exists idx_ooo_events_state_happened on public.ooo_events(state_id, happened_at desc);
create index if not exists idx_ooo_events_kind_happened on public.ooo_events(project_id, event_kind, happened_at desc);
create index if not exists idx_ooo_events_name_happened on public.ooo_events(project_id, event_name, happened_at desc);

alter table public.ooo_events enable row level security;

-- =============================================================================
-- 2) constraint / review columns on ooo_events (20260331194000 — columns only)
-- =============================================================================
alter table public.ooo_events
  add column if not exists confidence_status text not null default 'confirmed';

alter table public.ooo_events
  add column if not exists ambiguity_note text null;

alter table public.ooo_events
  add column if not exists change_unit_type text null;

alter table public.ooo_events
  add column if not exists change_unit_label text null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'ooo_events_confidence_status_check'
      and conrelid = 'public.ooo_events'::regclass
  ) then
    alter table public.ooo_events
      add constraint ooo_events_confidence_status_check
      check (confidence_status in ('confirmed','inferred','uncertain','conflicting'));
  end if;
end $$;

-- =============================================================================
-- 3) ACL helpers + non-recursive ooo_events RLS (20260401183000)
-- =============================================================================
create or replace function public.user_can_access_project_ooo(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.projects p
    where p.id = p_project_id and p.owner_id = auth.uid()
  )
  or exists (
    select 1 from public.project_collaborators c
    where c.project_id = p_project_id and c.user_id = auth.uid()
  );
$$;

create or replace function public.user_can_insert_ooo_event(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.projects p
    where p.id = p_project_id and p.owner_id = auth.uid()
  )
  or exists (
    select 1 from public.project_collaborators c
    where c.project_id = p_project_id
      and c.user_id = auth.uid()
      and c.role in ('maintainer', 'reviewer', 'contributor')
  );
$$;

revoke all on function public.user_can_access_project_ooo(uuid) from public;
revoke all on function public.user_can_insert_ooo_event(uuid) from public;
grant execute on function public.user_can_access_project_ooo(uuid) to authenticated;
grant execute on function public.user_can_insert_ooo_event(uuid) to authenticated;
grant execute on function public.user_can_access_project_ooo(uuid) to service_role;
grant execute on function public.user_can_insert_ooo_event(uuid) to service_role;

drop policy if exists "Users can read project collaborators with access" on public.project_collaborators;
create policy "Users can read project collaborators with access"
  on public.project_collaborators for select
  using (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
    or user_id = auth.uid()
  );

drop policy if exists "Users can read own ooo events" on public.ooo_events;
create policy "Users can read own ooo events"
  on public.ooo_events for select
  using (public.user_can_access_project_ooo(project_id));

drop policy if exists "Users with project access can insert ooo events" on public.ooo_events;
create policy "Users with project access can insert ooo events"
  on public.ooo_events for insert
  with check (public.user_can_insert_ooo_event(project_id));

-- =============================================================================
-- 4) client_event_id (20260705120000) — the script that failed on main
-- =============================================================================
alter table public.ooo_events
  add column if not exists client_event_id text null;

create unique index if not exists idx_ooo_events_project_client_event
  on public.ooo_events (project_id, client_event_id)
  where client_event_id is not null;

comment on column public.ooo_events.client_event_id is
  'Stable id from Rhino OOO History row — dedupes reconnect / multi-PC sync for the same vault.id';

-- =============================================================================
-- 5) Mist collaborator ACL (20260709120000) — the other script that failed on main
-- =============================================================================
drop policy if exists "Owners read own vault links" on public.ooo_vault_links;
drop policy if exists "Members read vault links" on public.ooo_vault_links;
create policy "Members read vault links"
  on public.ooo_vault_links for select
  using (
    auth.uid() = owner_id
    or public.user_can_access_project_ooo(esi_project_id)
  );

drop policy if exists "Read lanes for owned vaults" on public.ooo_timeline_lanes;
drop policy if exists "Read lanes for member vaults" on public.ooo_timeline_lanes;
create policy "Read lanes for member vaults"
  on public.ooo_timeline_lanes for select
  using (
    exists (
      select 1 from public.ooo_vault_links v
      where v.vault_id = ooo_timeline_lanes.vault_id
        and (
          v.owner_id = auth.uid()
          or public.user_can_access_project_ooo(v.esi_project_id)
        )
    )
  );

drop policy if exists "Read moments for linked vaults" on public.ooo_moments;
drop policy if exists "Read moments for member vaults" on public.ooo_moments;
create policy "Read moments for member vaults"
  on public.ooo_moments for select
  using (
    exists (
      select 1 from public.ooo_vault_links v
      where v.vault_id = ooo_moments.vault_id
        and (
          v.owner_id = auth.uid()
          or public.user_can_access_project_ooo(v.esi_project_id)
        )
    )
  );

drop policy if exists "Insert moments for linked vaults" on public.ooo_moments;
drop policy if exists "Insert moments for member vaults" on public.ooo_moments;
create policy "Insert moments for member vaults"
  on public.ooo_moments for insert
  with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.ooo_vault_links v
      where v.vault_id = ooo_moments.vault_id
        and (
          v.owner_id = auth.uid()
          or public.user_can_access_project_ooo(v.esi_project_id)
        )
    )
  );

-- =============================================================================
-- Verify
-- =============================================================================
select
  to_regclass('public.project_collaborators') as project_collaborators,
  to_regclass('public.ooo_events') as ooo_events,
  to_regprocedure('public.user_can_access_project_ooo(uuid)') as user_can_access_project_ooo,
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'ooo_events'
      and column_name = 'client_event_id'
  ) as has_client_event_id;
