-- =============================================================================
-- FULL SCHEMA PARITY CATCH-UP: apply on esi-dev / main (PRODUCTION)
-- Source: supabase/migrations/ ordered; skip drop_desktop_tables
-- Policies: DROP IF EXISTS before CREATE (quoted + unquoted names; schema-aware)
-- Generated: 2026-07-09 04:44 | files: 59
-- =============================================================================


-- ---------------------------------------------------------------------------
-- >>> 20260304000000_create_projects.sql
-- ---------------------------------------------------------------------------
-- Esi MVP: projects table + RLS
-- Run in Supabase SQL Editor or via Supabase CLI.

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  visibility text not null default 'private' check (visibility in ('private', 'unlisted', 'public')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_projects_owner_id on public.projects(owner_id);

alter table public.projects enable row level security;

drop policy if exists "Users can read own projects" on public.projects;

create policy "Users can read own projects"
  on public.projects for select
  using (auth.uid() = owner_id);

drop policy if exists "Users can insert own projects" on public.projects;

create policy "Users can insert own projects"
  on public.projects for insert
  with check (auth.uid() = owner_id);

drop policy if exists "Users can update own projects" on public.projects;

create policy "Users can update own projects"
  on public.projects for update
  using (auth.uid() = owner_id);

drop policy if exists "Users can delete own projects" on public.projects;

create policy "Users can delete own projects"
  on public.projects for delete
  using (auth.uid() = owner_id);

-- Optional: updated_at trigger
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists set_projects_updated_at on public.projects;
create trigger set_projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------------
-- >>> 20260304120000_add_import_intents_and_project_refs.sql
-- ---------------------------------------------------------------------------
create table if not exists public.project_commit_intents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  sealed_at timestamptz null,
  status text not null default 'staged' check (status in ('staged', 'sealed')),
  source_folder_name text null,
  files_json jsonb not null default '[]'::jsonb,
  warnings_json jsonb not null default '[]'::jsonb,
  sealed_state_id uuid null references public.states(id) on delete set null
);

create index if not exists idx_project_commit_intents_project_created
  on public.project_commit_intents(project_id, created_at desc);

create table if not exists public.project_refs (
  project_id uuid primary key references public.projects(id) on delete cascade,
  current_build_state_id uuid null references public.states(id) on delete set null,
  lane_head_model_state_id uuid null references public.states(id) on delete set null,
  lane_head_drawings_state_id uuid null references public.states(id) on delete set null,
  lane_head_presentation_state_id uuid null references public.states(id) on delete set null,
  lane_head_other_state_id uuid null references public.states(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.project_commit_intents enable row level security;
alter table public.project_refs enable row level security;

drop policy if exists "Users can read own project commit intents" on public.project_commit_intents;
drop policy if exists "Users can insert own project commit intents" on public.project_commit_intents;
drop policy if exists "Users can update own project commit intents" on public.project_commit_intents;

create policy "Users can read own project commit intents"
  on public.project_commit_intents for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own project commit intents" on public.project_commit_intents;

create policy "Users can insert own project commit intents"
  on public.project_commit_intents for insert
  with check (
    created_by = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can update own project commit intents" on public.project_commit_intents;

create policy "Users can update own project commit intents"
  on public.project_commit_intents for update
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can read own project refs" on public.project_refs;
drop policy if exists "Users can write own project refs" on public.project_refs;

create policy "Users can read own project refs"
  on public.project_refs for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  );

create policy "Users can write own project refs"
  on public.project_refs for all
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


-- ---------------------------------------------------------------------------
-- >>> 20260305100000_projects_slug_readme_license.sql
-- ---------------------------------------------------------------------------
-- Extended project fields: public path segment, design README, license, template

alter table public.projects
  add column if not exists slug text,
  add column if not exists owner_slug text,
  add column if not exists license text,
  add column if not exists readme text,
  add column if not exists template_key text;

-- Backfill slug / owner_slug for existing rows
update public.projects
set
  slug = coalesce(
    nullif(
      lower(regexp_replace(regexp_replace(trim(title), '[^a-zA-Z0-9]+', '-', 'g'), '^-|-$', '', 'g')),
      ''
    ),
    'project-' || left(id::text, 8)
  )
where slug is null or slug = '';

update public.projects
set owner_slug = coalesce(owner_slug, 'user-' || left(replace(owner_id::text, '-', ''), 8))
where owner_slug is null or owner_slug = '';

create unique index if not exists idx_projects_owner_id_slug on public.projects(owner_id, slug);


-- ---------------------------------------------------------------------------
-- >>> 20260305130000_create_project_memory.sql
-- ---------------------------------------------------------------------------
-- Esi MVP: project memory (states + state_files + storage bucket)
-- Run after:
-- 1) 20260304000000_create_projects.sql
-- 2) 20260305100000_projects_slug_readme_license.sql

alter table public.projects
  add column if not exists last_state_at timestamptz,
  add column if not exists state_count integer not null default 0,
  add column if not exists storage_bytes bigint not null default 0;

create table if not exists public.states (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  state_type text not null check (state_type in ('draft', 'commit')),
  commit_message text,
  parent_state_id uuid null references public.states(id) on delete set null,
  current boolean not null default false,
  source text not null check (source in ('sync_client', 'web_manual', 'api_rhino', 'api_other')),
  lane_key text null check (lane_key in ('model', 'drawings', 'presentation', 'other')),
  lineage_type text null
);

create index if not exists idx_states_project_created_at on public.states(project_id, created_at desc);
create index if not exists idx_states_project_current on public.states(project_id, current);
create unique index if not exists idx_states_project_current_unique
  on public.states(project_id)
  where current = true;

create table if not exists public.state_files (
  id uuid primary key default gen_random_uuid(),
  state_id uuid not null references public.states(id) on delete cascade,
  storage_path text not null unique,
  original_filename text not null,
  file_size_bytes bigint not null check (file_size_bytes >= 0),
  sha256 text not null,
  mime_type text not null,
  artifact_role text not null check (artifact_role in ('primary', 'preview')),
  created_at timestamptz not null default now()
);

create index if not exists idx_state_files_state_id on public.state_files(state_id);

alter table public.states enable row level security;
alter table public.state_files enable row level security;

drop policy if exists "Users can read own states" on public.states;
drop policy if exists "Users can insert own states" on public.states;
drop policy if exists "Users can update own states" on public.states;
drop policy if exists "Users can delete own states" on public.states;

create policy "Users can read own states"
  on public.states for select
  using (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own states" on public.states;

create policy "Users can insert own states"
  on public.states for insert
  with check (
    created_by = auth.uid()
    and exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can update own states" on public.states;

create policy "Users can update own states"
  on public.states for update
  using (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can delete own states" on public.states;

create policy "Users can delete own states"
  on public.states for delete
  using (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can read own state files" on public.state_files;
drop policy if exists "Users can insert own state files" on public.state_files;
drop policy if exists "Users can update own state files" on public.state_files;
drop policy if exists "Users can delete own state files" on public.state_files;

create policy "Users can read own state files"
  on public.state_files for select
  using (
    exists (
      select 1
      from public.states s
      join public.projects p on p.id = s.project_id
      where s.id = state_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own state files" on public.state_files;

create policy "Users can insert own state files"
  on public.state_files for insert
  with check (
    exists (
      select 1
      from public.states s
      join public.projects p on p.id = s.project_id
      where s.id = state_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can update own state files" on public.state_files;

create policy "Users can update own state files"
  on public.state_files for update
  using (
    exists (
      select 1
      from public.states s
      join public.projects p on p.id = s.project_id
      where s.id = state_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can delete own state files" on public.state_files;

create policy "Users can delete own state files"
  on public.state_files for delete
  using (
    exists (
      select 1
      from public.states s
      join public.projects p on p.id = s.project_id
      where s.id = state_id
        and p.owner_id = auth.uid()
    )
  );

insert into storage.buckets (id, name, public)
select 'state-files', 'state-files', false
where not exists (
  select 1 from storage.buckets where id = 'state-files'
);

drop policy if exists "Users can read own state storage" on storage.objects;
drop policy if exists "Users can insert own state storage" on storage.objects;
drop policy if exists "Users can update own state storage" on storage.objects;
drop policy if exists "Users can delete own state storage" on storage.objects;

create policy "Users can read own state storage"
  on storage.objects for select
  using (
    bucket_id = 'state-files'
    and split_part(name, '/', 1) = auth.uid()::text
  );

drop policy if exists "Users can insert own state storage" on storage.objects;

create policy "Users can insert own state storage"
  on storage.objects for insert
  with check (
    bucket_id = 'state-files'
    and split_part(name, '/', 1) = auth.uid()::text
  );

drop policy if exists "Users can update own state storage" on storage.objects;

create policy "Users can update own state storage"
  on storage.objects for update
  using (
    bucket_id = 'state-files'
    and split_part(name, '/', 1) = auth.uid()::text
  );

drop policy if exists "Users can delete own state storage" on storage.objects;

create policy "Users can delete own state storage"
  on storage.objects for delete
  using (
    bucket_id = 'state-files'
    and split_part(name, '/', 1) = auth.uid()::text
  );


-- ---------------------------------------------------------------------------
-- >>> 20260305150000_create_desktop_pairing_sessions.sql
-- ---------------------------------------------------------------------------
-- Esi MVP+: desktop pairing sessions for linking a project to a desktop client

create table if not exists public.desktop_pairing_sessions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  pairing_code text not null,
  status text not null default 'pending' check (status in ('pending', 'claimed', 'revoked', 'expired')),
  device_name text null,
  device_id text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null,
  claimed_at timestamptz null,
  revoked_at timestamptz null
);

create unique index if not exists idx_desktop_pairing_sessions_pairing_code
  on public.desktop_pairing_sessions(pairing_code);

create index if not exists idx_desktop_pairing_sessions_owner_project
  on public.desktop_pairing_sessions(owner_id, project_id, created_at desc);

create index if not exists idx_desktop_pairing_sessions_project_status
  on public.desktop_pairing_sessions(project_id, status, expires_at desc);

alter table public.desktop_pairing_sessions enable row level security;

drop policy if exists "Users can read own desktop pairing sessions" on public.desktop_pairing_sessions;
create policy "Users can read own desktop pairing sessions"
  on public.desktop_pairing_sessions for select
  using (auth.uid() = owner_id);

drop policy if exists "Users can insert own desktop pairing sessions" on public.desktop_pairing_sessions;
create policy "Users can insert own desktop pairing sessions"
  on public.desktop_pairing_sessions for insert
  with check (auth.uid() = owner_id);

drop policy if exists "Users can update own desktop pairing sessions" on public.desktop_pairing_sessions;
create policy "Users can update own desktop pairing sessions"
  on public.desktop_pairing_sessions for update
  using (auth.uid() = owner_id);

drop policy if exists "Users can delete own desktop pairing sessions" on public.desktop_pairing_sessions;
create policy "Users can delete own desktop pairing sessions"
  on public.desktop_pairing_sessions for delete
  using (auth.uid() = owner_id);

drop trigger if exists set_desktop_pairing_sessions_updated_at on public.desktop_pairing_sessions;
create trigger set_desktop_pairing_sessions_updated_at
  before update on public.desktop_pairing_sessions
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------------
-- >>> 20260305160000_create_desktop_auth_requests.sql
-- ---------------------------------------------------------------------------
-- Esi MVP+: desktop auth handoff request storage for Electron sign-in

create table if not exists public.desktop_auth_requests (
  id uuid primary key default gen_random_uuid(),
  device_id text not null,
  exchange_key_hash text not null,
  user_id uuid null references auth.users(id) on delete set null,
  user_email text null,
  user_display_name text null,
  status text not null default 'pending' check (status in ('pending', 'authenticated', 'exchanged', 'expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null,
  authenticated_at timestamptz null,
  exchanged_at timestamptz null
);

create unique index if not exists idx_desktop_auth_requests_exchange_key_hash
  on public.desktop_auth_requests(exchange_key_hash);

create index if not exists idx_desktop_auth_requests_device_status
  on public.desktop_auth_requests(device_id, status, expires_at desc);

alter table public.desktop_auth_requests enable row level security;

drop policy if exists "Public can insert desktop auth requests" on public.desktop_auth_requests;
create policy "Public can insert desktop auth requests"
  on public.desktop_auth_requests for insert
  with check (true);

drop policy if exists "Public can read desktop auth requests" on public.desktop_auth_requests;
create policy "Public can read desktop auth requests"
  on public.desktop_auth_requests for select
  using (expires_at > now());

drop policy if exists "Public can update desktop auth requests" on public.desktop_auth_requests;
create policy "Public can update desktop auth requests"
  on public.desktop_auth_requests for update
  using (expires_at > now())
  with check (expires_at > now());

drop trigger if exists set_desktop_auth_requests_updated_at on public.desktop_auth_requests;
create trigger set_desktop_auth_requests_updated_at
  before update on public.desktop_auth_requests
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------------
-- >>> 20260305170000_create_project_messages.sql
-- ---------------------------------------------------------------------------
create table if not exists public.project_messages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_display_name text not null default '',
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists project_messages_project_id_created_at_idx
  on public.project_messages(project_id, created_at desc);

alter table public.project_messages enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'project_messages'
      and policyname = 'project_messages_select_own'
  ) then
    drop policy if exists "project_messages_select_own" on public.project_messages;
    create policy project_messages_select_own
      on public.project_messages
      for select
      using (auth.uid() = owner_id);
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'project_messages'
      and policyname = 'project_messages_insert_own'
  ) then
    drop policy if exists "project_messages_insert_own" on public.project_messages;
    create policy project_messages_insert_own
      on public.project_messages
      for insert
      with check (auth.uid() = owner_id and auth.uid() = author_id);
  end if;
end $$;


-- ---------------------------------------------------------------------------
-- >>> 20260321090000_restore_desktop_tables.sql
-- ---------------------------------------------------------------------------
-- Restore desktop app support tables (Electron auth handoff + project pairing codes).
-- The earlier migration 20260320140000_drop_desktop_tables.sql removed these.
--
-- This migration also adds the minimal storage required for the desktop exchange flow:
-- we store the Supabase access token so the desktop can use it as `Authorization: Bearer <token>`
-- for subsequent `/api/projects/*` and `/api/desktop/pairing/claim` requests.

-- ---------- desktop_auth_requests ----------
create table if not exists public.desktop_auth_requests (
  id uuid primary key default gen_random_uuid(),
  device_id text not null,
  exchange_key_hash text not null,
  user_id uuid null references auth.users(id) on delete set null,
  user_email text null,
  user_display_name text null,
  status text not null default 'pending' check (status in ('pending', 'authenticated', 'exchanged', 'expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null,
  authenticated_at timestamptz null,
  exchanged_at timestamptz null,

  -- Desktop exchange result: Supabase access token that the desktop can use for RLS.
  supabase_access_token text null
);

create unique index if not exists idx_desktop_auth_requests_exchange_key_hash
  on public.desktop_auth_requests(exchange_key_hash);

create index if not exists idx_desktop_auth_requests_device_status
  on public.desktop_auth_requests(device_id, status, expires_at desc);

alter table public.desktop_auth_requests enable row level security;

drop policy if exists "Public can insert desktop auth requests" on public.desktop_auth_requests;
create policy "Public can insert desktop auth requests"
  on public.desktop_auth_requests for insert
  with check (true);

drop policy if exists "Public can read desktop auth requests" on public.desktop_auth_requests;
create policy "Public can read desktop auth requests"
  on public.desktop_auth_requests for select
  using (expires_at > now());

drop policy if exists "Public can update desktop auth requests" on public.desktop_auth_requests;
create policy "Public can update desktop auth requests"
  on public.desktop_auth_requests for update
  using (expires_at > now())
  with check (expires_at > now());

drop trigger if exists set_desktop_auth_requests_updated_at on public.desktop_auth_requests;
create trigger set_desktop_auth_requests_updated_at
  before update on public.desktop_auth_requests
  for each row execute function public.set_updated_at();

-- ---------- desktop_pairing_sessions ----------
create table if not exists public.desktop_pairing_sessions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  pairing_code text not null,
  status text not null default 'pending' check (status in ('pending', 'claimed', 'revoked', 'expired')),
  device_name text null,
  device_id text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null,
  claimed_at timestamptz null,
  revoked_at timestamptz null
);

create unique index if not exists idx_desktop_pairing_sessions_pairing_code
  on public.desktop_pairing_sessions(pairing_code);

create index if not exists idx_desktop_pairing_sessions_owner_project
  on public.desktop_pairing_sessions(owner_id, project_id, created_at desc);

create index if not exists idx_desktop_pairing_sessions_project_status
  on public.desktop_pairing_sessions(project_id, status, expires_at desc);

alter table public.desktop_pairing_sessions enable row level security;

drop policy if exists "Users can read own desktop pairing sessions" on public.desktop_pairing_sessions;
create policy "Users can read own desktop pairing sessions"
  on public.desktop_pairing_sessions for select
  using (auth.uid() = owner_id);

drop policy if exists "Users can insert own desktop pairing sessions" on public.desktop_pairing_sessions;
create policy "Users can insert own desktop pairing sessions"
  on public.desktop_pairing_sessions for insert
  with check (auth.uid() = owner_id);

drop policy if exists "Users can update own desktop pairing sessions" on public.desktop_pairing_sessions;
create policy "Users can update own desktop pairing sessions"
  on public.desktop_pairing_sessions for update
  using (auth.uid() = owner_id);

drop policy if exists "Users can delete own desktop pairing sessions" on public.desktop_pairing_sessions;
create policy "Users can delete own desktop pairing sessions"
  on public.desktop_pairing_sessions for delete
  using (auth.uid() = owner_id);

drop trigger if exists set_desktop_pairing_sessions_updated_at on public.desktop_pairing_sessions;
create trigger set_desktop_pairing_sessions_updated_at
  before update on public.desktop_pairing_sessions
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------------
-- >>> 20260324180000_user_ooo_entitlements.sql
-- ---------------------------------------------------------------------------
-- Per-account OOO module grants. Intersected with deployment ceiling (ESI_OOO_ENABLED_MODULES).
-- No row = use deployment ceiling only.

create table if not exists public.user_ooo_entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  modules text[] not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_ooo_entitlements_user on public.user_ooo_entitlements(user_id);

alter table public.user_ooo_entitlements enable row level security;

drop policy if exists "Users can read own user_ooo_entitlements" on public.user_ooo_entitlements;
drop policy if exists "Users can upsert own user_ooo_entitlements" on public.user_ooo_entitlements;
drop policy if exists "Users can delete own user_ooo_entitlements" on public.user_ooo_entitlements;

create policy "Users can read own user_ooo_entitlements"
  on public.user_ooo_entitlements for select
  using (auth.uid() = user_id);

-- Allow account owner to manage their row (Settings / future admin UI).
drop policy if exists "Users can insert own user_ooo_entitlements" on public.user_ooo_entitlements;
create policy "Users can insert own user_ooo_entitlements"
  on public.user_ooo_entitlements for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own user_ooo_entitlements" on public.user_ooo_entitlements;

create policy "Users can update own user_ooo_entitlements"
  on public.user_ooo_entitlements for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own user_ooo_entitlements" on public.user_ooo_entitlements;

create policy "Users can delete own user_ooo_entitlements"
  on public.user_ooo_entitlements for delete
  using (auth.uid() = user_id);


-- ---------------------------------------------------------------------------
-- >>> 20260325120000_desktop_auth_refresh_token.sql
-- ---------------------------------------------------------------------------
-- Store Supabase refresh token alongside access token so the desktop app can
-- renew JWTs without forcing a full browser sign-in every hour.

alter table public.desktop_auth_requests
  add column if not exists supabase_refresh_token text null;

comment on column public.desktop_auth_requests.supabase_refresh_token is
  'Supabase Auth refresh token; returned once to desktop at /api/desktop/auth/exchange.';


-- ---------------------------------------------------------------------------
-- >>> 20260329120000_project_engagement.sql
-- ---------------------------------------------------------------------------
-- Stars, public page visits, forks (GitHub-style engagement)

alter table public.projects
  add column if not exists fork_parent_id uuid references public.projects(id) on delete set null,
  add column if not exists star_count integer not null default 0,
  add column if not exists public_page_visits integer not null default 0,
  add column if not exists fork_count integer not null default 0;

create index if not exists idx_projects_fork_parent_id on public.projects(fork_parent_id);

create table if not exists public.project_stars (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create index if not exists idx_project_stars_user_id on public.project_stars(user_id);

alter table public.project_stars enable row level security;

-- Star: user rows; owners see stars on their vaults
drop policy if exists "project_stars_select_own" on public.project_stars;
create policy "project_stars_select_own"
  on public.project_stars for select
  using (auth.uid() = user_id);

drop policy if exists "project_stars_select_owner_projects" on public.project_stars;

create policy "project_stars_select_owner_projects"
  on public.project_stars for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "project_stars_insert_if_allowed" on public.project_stars;

create policy "project_stars_insert_if_allowed"
  on public.project_stars for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id
      and (
        p.owner_id = auth.uid()
        or p.visibility in ('public', 'unlisted')
      )
    )
  );

drop policy if exists "project_stars_delete_own" on public.project_stars;

create policy "project_stars_delete_own"
  on public.project_stars for delete
  using (auth.uid() = user_id);

-- Read public/unlisted project rows (metadata) for stars, forks, discovery
drop policy if exists "projects_select_public_unlisted" on public.projects;
create policy "projects_select_public_unlisted"
  on public.projects for select
  using (
    visibility in ('public', 'unlisted')
    and auth.uid() is not null
  );

create or replace function public.bump_project_star_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.projects set star_count = star_count + 1 where id = new.project_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.projects set star_count = greatest(0, star_count - 1) where id = old.project_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_project_stars_bump on public.project_stars;
create trigger trg_project_stars_bump
  after insert or delete on public.project_stars
  for each row execute function public.bump_project_star_count();

create or replace function public.bump_project_fork_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' and new.fork_parent_id is not null then
    update public.projects set fork_count = fork_count + 1 where id = new.fork_parent_id;
  elsif tg_op = 'DELETE' and old.fork_parent_id is not null then
    update public.projects set fork_count = greatest(0, fork_count - 1) where id = old.fork_parent_id;
  elsif tg_op = 'UPDATE' then
    if old.fork_parent_id is distinct from new.fork_parent_id then
      if old.fork_parent_id is not null then
        update public.projects set fork_count = greatest(0, fork_count - 1) where id = old.fork_parent_id;
      end if;
      if new.fork_parent_id is not null then
        update public.projects set fork_count = fork_count + 1 where id = new.fork_parent_id;
      end if;
    end if;
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_projects_fork_count on public.projects;
create trigger trg_projects_fork_count
  after insert or delete or update of fork_parent_id on public.projects
  for each row execute function public.bump_project_fork_count();

-- Anonymous / cookie-less visit counter for public vault pages
create or replace function public.increment_project_public_views(pid uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.projects
  set public_page_visits = public_page_visits + 1
  where id = pid and visibility in ('public', 'unlisted');
end;
$$;

grant execute on function public.increment_project_public_views(uuid) to anon, authenticated;


-- ---------------------------------------------------------------------------
-- >>> 20260329200000_project_watch_subscriptions.sql
-- ---------------------------------------------------------------------------
-- Per-user vault notification watch level (GitHub-style) + optional custom event keys

create table if not exists public.project_watch_subscriptions (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  level text not null default 'participating'
    check (level in ('participating', 'all', 'ignore', 'custom')),
  custom_events jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create index if not exists idx_project_watch_user_id on public.project_watch_subscriptions(user_id);

alter table public.project_watch_subscriptions enable row level security;

drop policy if exists "project_watch_select_own" on public.project_watch_subscriptions;

create policy "project_watch_select_own"
  on public.project_watch_subscriptions for select
  using (auth.uid() = user_id);

drop policy if exists "project_watch_insert_if_project_accessible" on public.project_watch_subscriptions;

create policy "project_watch_insert_if_project_accessible"
  on public.project_watch_subscriptions for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id
      and (
        p.owner_id = auth.uid()
        or p.visibility in ('public', 'unlisted')
      )
    )
  );

drop policy if exists "project_watch_update_own" on public.project_watch_subscriptions;

create policy "project_watch_update_own"
  on public.project_watch_subscriptions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "project_watch_delete_own" on public.project_watch_subscriptions;

create policy "project_watch_delete_own"
  on public.project_watch_subscriptions for delete
  using (auth.uid() = user_id);

drop trigger if exists set_project_watch_updated_at on public.project_watch_subscriptions;
create trigger set_project_watch_updated_at
  before update on public.project_watch_subscriptions
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------------
-- >>> 20260329210000_toggle_project_star_rpc.sql
-- ---------------------------------------------------------------------------
-- Reliable star toggle: SECURITY DEFINER bypasses RLS edge cases on project_stars / nested EXISTS checks.

create or replace function public.toggle_project_star(p_project_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_was_starred boolean;
  v_count integer;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  if not exists (
    select 1 from public.projects p
    where p.id = p_project_id
      and (p.owner_id = v_uid or p.visibility in ('public', 'unlisted'))
  ) then
    return null;
  end if;

  select exists (
    select 1 from public.project_stars s
    where s.project_id = p_project_id and s.user_id = v_uid
  ) into v_was_starred;

  if v_was_starred then
    delete from public.project_stars
    where project_id = p_project_id and user_id = v_uid;
  else
    insert into public.project_stars (project_id, user_id) values (p_project_id, v_uid);
  end if;

  select coalesce(star_count, 0) into v_count
  from public.projects where id = p_project_id;

  return jsonb_build_object('starred', (not v_was_starred)::boolean, 'star_count', v_count);
end;
$$;

revoke all on function public.toggle_project_star(uuid) from public;
grant execute on function public.toggle_project_star(uuid) to authenticated;


-- ---------------------------------------------------------------------------
-- >>> 20260330040000_add_states_ooo_version.sql
-- ---------------------------------------------------------------------------
-- Persist OOO model version selected at commit time.
alter table public.states
  add column if not exists ooo_version text null;

-- Ensure only known OOO version names are stored (or null for legacy rows).
alter table public.states
  drop constraint if exists states_ooo_version_check;

alter table public.states
  add constraint states_ooo_version_check
  check (
    ooo_version is null
    or ooo_version in ('moment', 'echo', 'trace', 'snapshot', 'chronicle')
  );


-- ---------------------------------------------------------------------------
-- >>> 20260330050000_add_training_consent_dataset_provenance.sql
-- ---------------------------------------------------------------------------
-- OOO training governance + provenance foundation
-- Purpose: support consent-first training pipelines and creative-process traceability.

create table if not exists public.training_consent (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  project_id uuid null references public.projects(id) on delete cascade,
  state_id uuid null references public.states(id) on delete cascade,
  artifact_sha256 text null,
  decided_by_user_id uuid not null references auth.users(id) on delete cascade,
  decided_at timestamptz not null default now(),
  status text not null check (status in ('allow','deny','revoked')),
  scope text not null check (scope in ('analytics_only','internal_model_training','product_model_training')),
  legal_basis text null,
  retention_days integer null check (retention_days is null or retention_days > 0),
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_training_consent_org on public.training_consent(org_id, decided_at desc);
create index if not exists idx_training_consent_project on public.training_consent(project_id, decided_at desc);
create index if not exists idx_training_consent_state on public.training_consent(state_id, decided_at desc);
create index if not exists idx_training_consent_artifact on public.training_consent(artifact_sha256);

create table if not exists public.training_dataset_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  project_id uuid not null references public.projects(id) on delete cascade,
  state_id uuid not null references public.states(id) on delete cascade,
  source_artifact_sha256 text not null,
  source_storage_path text not null,
  source_mime_type text not null,
  source_role text not null check (source_role in ('primary','preview','derived_preview','metadata_sidecar')),
  derived_storage_path text null,
  derived_sha256 text null,
  derived_format text null,
  lane_key text null check (lane_key is null or lane_key in ('model','drawings','presentation','other')),
  ooo_version text null check (ooo_version is null or ooo_version in ('moment', 'echo', 'trace', 'snapshot', 'chronicle')),
  commit_message text null,
  consent_status text not null check (consent_status in ('allow','deny','revoked')),
  consent_scope text null check (consent_scope is null or consent_scope in ('analytics_only','internal_model_training','product_model_training')),
  eligible boolean not null default false,
  ingested_at timestamptz not null default now(),
  excluded_at timestamptz null,
  exclusion_reason text null,
  created_at timestamptz not null default now()
);

create index if not exists idx_training_items_org on public.training_dataset_items(org_id, ingested_at desc);
create index if not exists idx_training_items_project on public.training_dataset_items(project_id, ingested_at desc);
create index if not exists idx_training_items_state on public.training_dataset_items(state_id);
create index if not exists idx_training_items_eligible on public.training_dataset_items(eligible, ingested_at desc);
create index if not exists idx_training_items_source_sha on public.training_dataset_items(source_artifact_sha256);

create table if not exists public.provenance_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  project_id uuid not null references public.projects(id) on delete cascade,
  state_id uuid null references public.states(id) on delete set null,
  event_type text not null check (
    event_type in (
      'import',
      'commit',
      'restore',
      'derive_preview',
      'compare',
      'export',
      'agent_suggestion',
      'agent_accept',
      'agent_reject'
    )
  ),
  actor_user_id uuid null references auth.users(id) on delete set null,
  actor_type text not null check (actor_type in ('human','system','agent')),
  parent_state_id uuid null references public.states(id) on delete set null,
  child_state_id uuid null references public.states(id) on delete set null,
  source_artifact_sha256 text null,
  target_artifact_sha256 text null,
  lane_key text null check (lane_key is null or lane_key in ('model','drawings','presentation','other')),
  ooo_version text null check (ooo_version is null or ooo_version in ('moment', 'echo', 'trace', 'snapshot', 'chronicle')),
  tool_name text null,
  tool_version text null,
  client_surface text null,
  metadata jsonb not null default '{}'::jsonb,
  happened_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_provenance_org on public.provenance_events(org_id, happened_at desc);
create index if not exists idx_provenance_project on public.provenance_events(project_id, happened_at desc);
create index if not exists idx_provenance_state on public.provenance_events(state_id, happened_at desc);
create index if not exists idx_provenance_event_type on public.provenance_events(event_type, happened_at desc);

-- Security baseline: keep private by default under RLS.
alter table public.training_consent enable row level security;
alter table public.training_dataset_items enable row level security;
alter table public.provenance_events enable row level security;

drop policy if exists "Users can read own training consent" on public.training_consent;
create policy "Users can read own training consent"
  on public.training_consent for select
  using (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own training consent" on public.training_consent;
create policy "Users can insert own training consent"
  on public.training_consent for insert
  with check (
    decided_by_user_id = auth.uid()
    and (
      project_id is null
      or exists (
        select 1 from public.projects p
        where p.id = project_id
          and p.owner_id = auth.uid()
      )
    )
  );

drop policy if exists "Users can read own training dataset items" on public.training_dataset_items;
create policy "Users can read own training dataset items"
  on public.training_dataset_items for select
  using (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can read own provenance events" on public.provenance_events;
create policy "Users can read own provenance events"
  on public.provenance_events for select
  using (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );


-- ---------------------------------------------------------------------------
-- >>> 20260330120000_states_ooo_version_auto.sql
-- ---------------------------------------------------------------------------
-- Allow `auto` OOO tier (engine picks best bundle); desktop + API send ooo_version=auto.
alter table public.states
  drop constraint if exists states_ooo_version_check;

alter table public.states
  add constraint states_ooo_version_check
  check (
    ooo_version is null
    or ooo_version in ('auto', 'moment', 'echo', 'trace', 'snapshot', 'chronicle')
  );


-- ---------------------------------------------------------------------------
-- >>> 20260331100000_state_preview_jobs.sql
-- ---------------------------------------------------------------------------
-- OOO preview generation queue and status tracking
create table if not exists public.state_preview_jobs (
  id uuid primary key default gen_random_uuid(),
  state_id uuid not null references public.states(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  source_file_id uuid null references public.state_files(id) on delete set null,
  status text not null check (status in ('pending', 'processing', 'ready', 'degraded', 'failed')),
  source_ext text null,
  source_mime_type text null,
  lane_key text null check (lane_key is null or lane_key in ('model', 'drawings', 'presentation', 'other')),
  generator_targets text[] not null default array[]::text[],
  manifest jsonb not null default '{}'::jsonb,
  error_message text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz null
);

create index if not exists idx_state_preview_jobs_state_created
  on public.state_preview_jobs(state_id, created_at desc);
create index if not exists idx_state_preview_jobs_project_status
  on public.state_preview_jobs(project_id, status, created_at desc);

alter table public.state_preview_jobs enable row level security;

drop policy if exists "Users can read own state preview jobs" on public.state_preview_jobs;
create policy "Users can read own state preview jobs"
  on public.state_preview_jobs for select
  using (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own state preview jobs" on public.state_preview_jobs;
create policy "Users can insert own state preview jobs"
  on public.state_preview_jobs for insert
  with check (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can update own state preview jobs" on public.state_preview_jobs;
create policy "Users can update own state preview jobs"
  on public.state_preview_jobs for update
  using (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop trigger if exists set_state_preview_jobs_updated_at on public.state_preview_jobs;
create trigger set_state_preview_jobs_updated_at
  before update on public.state_preview_jobs
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------------
-- >>> 20260331113000_add_states_branch_name.sql
-- ---------------------------------------------------------------------------
-- Persist OOO branch label on each committed state for Chronicle/UI badges.
alter table public.states
  add column if not exists branch_name text null;

create index if not exists idx_states_project_branch_created_at
  on public.states(project_id, branch_name, created_at desc);


-- ---------------------------------------------------------------------------
-- >>> 20260331122000_add_state_files_source_relative_path.sql
-- ---------------------------------------------------------------------------
-- Persist file path at commit-time for exact branch/path attribution.
alter table public.state_files
  add column if not exists source_relative_path text null;

create index if not exists idx_state_files_state_role_relpath
  on public.state_files(state_id, artifact_role, source_relative_path);


-- ---------------------------------------------------------------------------
-- >>> 20260331130000_add_cas_objects_and_state_file_hash_fields.sql
-- ---------------------------------------------------------------------------
-- Phase B/A/C foundation: content-addressed objects + state file hash metadata.

create table if not exists public.cas_objects (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  hash_algo text not null check (hash_algo in ('sha256')),
  blob_hash text not null,
  byte_size bigint not null check (byte_size >= 0),
  storage_path text not null,
  mime_type text null,
  created_at timestamptz not null default now(),
  unique (owner_user_id, hash_algo, blob_hash, byte_size)
);

create index if not exists idx_cas_objects_owner_created_at
  on public.cas_objects(owner_user_id, created_at desc);

alter table public.state_files
  add column if not exists hash_algo text null check (hash_algo is null or hash_algo in ('sha256')),
  add column if not exists canonical_hash text null,
  add column if not exists semantic_hash text null,
  add column if not exists cas_object_id uuid null references public.cas_objects(id) on delete set null;

-- Existing schema created a unique storage_path; CAS dedupe needs shared storage paths across state rows.
alter table public.state_files
  drop constraint if exists state_files_storage_path_key;
drop index if exists state_files_storage_path_key;

create index if not exists idx_state_files_storage_path
  on public.state_files(storage_path);

create index if not exists idx_state_files_cas_object_id
  on public.state_files(cas_object_id);


-- ---------------------------------------------------------------------------
-- >>> 20260331142000_provenance_events_insert_policy.sql
-- ---------------------------------------------------------------------------
-- Enable authenticated owners to write provenance audit records.

drop policy if exists "Users can insert own provenance events" on public.provenance_events;
create policy "Users can insert own provenance events"
  on public.provenance_events for insert
  with check (
    actor_user_id = auth.uid()
    and (
      project_id is not null
      and exists (
        select 1
        from public.projects p
        where p.id = project_id
          and p.owner_id = auth.uid()
      )
    )
  );


-- ---------------------------------------------------------------------------
-- >>> 20260331150000_ooo_merge_dag_and_requests.sql
-- ---------------------------------------------------------------------------
-- OOO-MERGE: DAG parent edges + merge planning/execution artifacts.

create table if not exists public.state_parents (
  id uuid primary key default gen_random_uuid(),
  child_state_id uuid not null references public.states(id) on delete cascade,
  parent_state_id uuid not null references public.states(id) on delete cascade,
  parent_role text not null check (parent_role in ('base', 'left', 'right', 'other')),
  created_at timestamptz not null default now(),
  unique (child_state_id, parent_state_id)
);

create index if not exists idx_state_parents_child on public.state_parents(child_state_id);
create index if not exists idx_state_parents_parent on public.state_parents(parent_state_id);

create table if not exists public.merge_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  base_state_id uuid null references public.states(id) on delete set null,
  left_state_id uuid not null references public.states(id) on delete cascade,
  right_state_id uuid not null references public.states(id) on delete cascade,
  status text not null check (status in ('open', 'conflicted', 'merged', 'cancelled')),
  risk text not null default 'medium' check (risk in ('low', 'medium', 'high')),
  auto_mergeable boolean not null default false,
  conflict_envelope jsonb not null default '{}'::jsonb,
  resolution jsonb not null default '{}'::jsonb,
  merged_state_id uuid null references public.states(id) on delete set null,
  created_by uuid not null references auth.users(id) on delete cascade,
  resolved_by uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz null
);

create index if not exists idx_merge_requests_project_created on public.merge_requests(project_id, created_at desc);
create index if not exists idx_merge_requests_project_status on public.merge_requests(project_id, status);

alter table public.state_parents enable row level security;
alter table public.merge_requests enable row level security;

drop policy if exists "Users can read own state parents" on public.state_parents;
create policy "Users can read own state parents"
  on public.state_parents for select
  using (
    exists (
      select 1
      from public.states s
      join public.projects p on p.id = s.project_id
      where s.id = child_state_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own state parents" on public.state_parents;
create policy "Users can insert own state parents"
  on public.state_parents for insert
  with check (
    exists (
      select 1
      from public.states s
      join public.projects p on p.id = s.project_id
      where s.id = child_state_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can read own merge requests" on public.merge_requests;
create policy "Users can read own merge requests"
  on public.merge_requests for select
  using (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own merge requests" on public.merge_requests;
create policy "Users can insert own merge requests"
  on public.merge_requests for insert
  with check (
    created_by = auth.uid()
    and exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can update own merge requests" on public.merge_requests;
create policy "Users can update own merge requests"
  on public.merge_requests for update
  using (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop trigger if exists set_merge_requests_updated_at on public.merge_requests;
create trigger set_merge_requests_updated_at
  before update on public.merge_requests
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------------
-- >>> 20260331162000_add_ooo_staging_sets.sql
-- ---------------------------------------------------------------------------
-- OOO staging index (v1): persisted stage/unstage + commit intent draft.

create table if not exists public.ooo_staged_sets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'open' check (status in ('open', 'committed', 'discarded')),
  name text null,
  base_state_id uuid null references public.states(id) on delete set null,
  intent_note text null,
  committed_state_id uuid null references public.states(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ooo_staged_sets_project_user_status
  on public.ooo_staged_sets(project_id, user_id, status, updated_at desc);

create table if not exists public.ooo_staged_items (
  id uuid primary key default gen_random_uuid(),
  staged_set_id uuid not null references public.ooo_staged_sets(id) on delete cascade,
  relative_path text not null,
  operation text not null default 'modified' check (operation in ('added', 'modified', 'deleted', 'renamed', 'moved')),
  role_hint text not null default 'other' check (role_hint in ('primary', 'preview', 'other')),
  staged boolean not null default true,
  source_sha256 text null,
  target_sha256 text null,
  source_storage_path text null,
  target_storage_path text null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (staged_set_id, relative_path)
);

create index if not exists idx_ooo_staged_items_set_staged
  on public.ooo_staged_items(staged_set_id, staged, updated_at desc);

alter table public.ooo_staged_sets enable row level security;
alter table public.ooo_staged_items enable row level security;

drop policy if exists "Users can read own staged sets" on public.ooo_staged_sets;
create policy "Users can read own staged sets"
  on public.ooo_staged_sets for select
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own staged sets" on public.ooo_staged_sets;
create policy "Users can insert own staged sets"
  on public.ooo_staged_sets for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can update own staged sets" on public.ooo_staged_sets;
create policy "Users can update own staged sets"
  on public.ooo_staged_sets for update
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can read own staged items" on public.ooo_staged_items;
create policy "Users can read own staged items"
  on public.ooo_staged_items for select
  using (
    exists (
      select 1
      from public.ooo_staged_sets s
      join public.projects p on p.id = s.project_id
      where s.id = staged_set_id
        and s.user_id = auth.uid()
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own staged items" on public.ooo_staged_items;
create policy "Users can insert own staged items"
  on public.ooo_staged_items for insert
  with check (
    exists (
      select 1
      from public.ooo_staged_sets s
      join public.projects p on p.id = s.project_id
      where s.id = staged_set_id
        and s.user_id = auth.uid()
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can update own staged items" on public.ooo_staged_items;
create policy "Users can update own staged items"
  on public.ooo_staged_items for update
  using (
    exists (
      select 1
      from public.ooo_staged_sets s
      join public.projects p on p.id = s.project_id
      where s.id = staged_set_id
        and s.user_id = auth.uid()
        and p.owner_id = auth.uid()
    )
  );

drop trigger if exists set_ooo_staged_sets_updated_at on public.ooo_staged_sets;
create trigger set_ooo_staged_sets_updated_at
  before update on public.ooo_staged_sets
  for each row execute function public.set_updated_at();

drop trigger if exists set_ooo_staged_items_updated_at on public.ooo_staged_items;
create trigger set_ooo_staged_items_updated_at
  before update on public.ooo_staged_items
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------------
-- >>> 20260331173000_add_ooo_pull_requests_collaboration.sql
-- ---------------------------------------------------------------------------
-- OOO Pull Requests: collaboration roles + PR social layer.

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

create table if not exists public.pull_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  source_branch text not null,
  target_branch text not null default 'main',
  source_head_state_id uuid null references public.states(id) on delete set null,
  target_head_state_id uuid null references public.states(id) on delete set null,
  title text not null,
  description text null,
  status text not null default 'open' check (status in ('open', 'approved', 'changes_requested', 'merged', 'closed')),
  approvals_required int not null default 1 check (approvals_required >= 1 and approvals_required <= 10),
  merge_request_id uuid null references public.merge_requests(id) on delete set null,
  merged_state_id uuid null references public.states(id) on delete set null,
  created_by uuid not null references auth.users(id) on delete cascade,
  merged_by uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  merged_at timestamptz null
);

create index if not exists idx_pull_requests_project_status
  on public.pull_requests(project_id, status, updated_at desc);

create table if not exists public.pull_request_reviews (
  id uuid primary key default gen_random_uuid(),
  pull_request_id uuid not null references public.pull_requests(id) on delete cascade,
  reviewer_user_id uuid not null references auth.users(id) on delete cascade,
  decision text not null check (decision in ('approved', 'changes_requested', 'commented')),
  body text null,
  reviewed_source_head_state_id uuid null references public.states(id) on delete set null,
  dismissed boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_pr_reviews_pr_created
  on public.pull_request_reviews(pull_request_id, created_at desc);
create index if not exists idx_pr_reviews_pr_reviewer_created
  on public.pull_request_reviews(pull_request_id, reviewer_user_id, created_at desc);

create table if not exists public.pull_request_comments (
  id uuid primary key default gen_random_uuid(),
  pull_request_id uuid not null references public.pull_requests(id) on delete cascade,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  file_path text null,
  line_start int null,
  line_end int null,
  created_at timestamptz not null default now()
);

create index if not exists idx_pr_comments_pr_created
  on public.pull_request_comments(pull_request_id, created_at asc);

alter table public.project_collaborators enable row level security;
alter table public.pull_requests enable row level security;
alter table public.pull_request_reviews enable row level security;
alter table public.pull_request_comments enable row level security;

drop policy if exists "Users can read project collaborators with access" on public.project_collaborators;
create policy "Users can read project collaborators with access"
  on public.project_collaborators for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.project_collaborators c
      where c.project_id = project_id and c.user_id = auth.uid()
    )
  );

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

drop policy if exists "Users can read pull requests with access" on public.pull_requests;
create policy "Users can read pull requests with access"
  on public.pull_requests for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.project_collaborators c
      where c.project_id = project_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "Users with write access can insert pull requests" on public.pull_requests;
create policy "Users with write access can insert pull requests"
  on public.pull_requests for insert
  with check (
    created_by = auth.uid()
    and (
      exists (
        select 1 from public.projects p
        where p.id = project_id and p.owner_id = auth.uid()
      )
      or exists (
        select 1 from public.project_collaborators c
        where c.project_id = project_id
          and c.user_id = auth.uid()
          and c.role in ('maintainer', 'contributor')
      )
    )
  );

drop policy if exists "Users with review/merge access can update pull requests" on public.pull_requests;
create policy "Users with review/merge access can update pull requests"
  on public.pull_requests for update
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.project_collaborators c
      where c.project_id = project_id
        and c.user_id = auth.uid()
        and c.role in ('maintainer', 'reviewer')
    )
  );

drop policy if exists "Users with project access can read PR reviews" on public.pull_request_reviews;
create policy "Users with project access can read PR reviews"
  on public.pull_request_reviews for select
  using (
    exists (
      select 1
      from public.pull_requests pr
      join public.projects p on p.id = pr.project_id
      where pr.id = pull_request_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1
      from public.pull_requests pr
      join public.project_collaborators c on c.project_id = pr.project_id
      where pr.id = pull_request_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "Users with review access can insert PR reviews" on public.pull_request_reviews;
create policy "Users with review access can insert PR reviews"
  on public.pull_request_reviews for insert
  with check (
    reviewer_user_id = auth.uid()
    and (
      exists (
        select 1
        from public.pull_requests pr
        join public.projects p on p.id = pr.project_id
        where pr.id = pull_request_id and p.owner_id = auth.uid()
      )
      or exists (
        select 1
        from public.pull_requests pr
        join public.project_collaborators c on c.project_id = pr.project_id
        where pr.id = pull_request_id
          and c.user_id = auth.uid()
          and c.role in ('maintainer', 'reviewer')
      )
    )
  );

drop policy if exists "Users with project access can read PR comments" on public.pull_request_comments;
create policy "Users with project access can read PR comments"
  on public.pull_request_comments for select
  using (
    exists (
      select 1
      from public.pull_requests pr
      join public.projects p on p.id = pr.project_id
      where pr.id = pull_request_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1
      from public.pull_requests pr
      join public.project_collaborators c on c.project_id = pr.project_id
      where pr.id = pull_request_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "Users with project access can insert PR comments" on public.pull_request_comments;
create policy "Users with project access can insert PR comments"
  on public.pull_request_comments for insert
  with check (
    author_user_id = auth.uid()
    and (
      exists (
        select 1
        from public.pull_requests pr
        join public.projects p on p.id = pr.project_id
        where pr.id = pull_request_id and p.owner_id = auth.uid()
      )
      or exists (
        select 1
        from public.pull_requests pr
        join public.project_collaborators c on c.project_id = pr.project_id
        where pr.id = pull_request_id and c.user_id = auth.uid()
      )
    )
  );

drop trigger if exists set_project_collaborators_updated_at on public.project_collaborators;
create trigger set_project_collaborators_updated_at
  before update on public.project_collaborators
  for each row execute function public.set_updated_at();

drop trigger if exists set_pull_requests_updated_at on public.pull_requests;
create trigger set_pull_requests_updated_at
  before update on public.pull_requests
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------------
-- >>> 20260331180000_add_pull_request_reviewer_assignments.sql
-- ---------------------------------------------------------------------------
-- PR reviewer assignment support.

create table if not exists public.pull_request_reviewer_assignments (
  id uuid primary key default gen_random_uuid(),
  pull_request_id uuid not null references public.pull_requests(id) on delete cascade,
  reviewer_user_id uuid not null references auth.users(id) on delete cascade,
  assigned_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (pull_request_id, reviewer_user_id)
);

create index if not exists idx_pr_assignments_pr on public.pull_request_reviewer_assignments(pull_request_id, created_at desc);
create index if not exists idx_pr_assignments_reviewer on public.pull_request_reviewer_assignments(reviewer_user_id, created_at desc);

alter table public.pull_request_reviewer_assignments enable row level security;

drop policy if exists "Users with project access can read PR assignments" on public.pull_request_reviewer_assignments;
create policy "Users with project access can read PR assignments"
  on public.pull_request_reviewer_assignments for select
  using (
    exists (
      select 1
      from public.pull_requests pr
      join public.projects p on p.id = pr.project_id
      where pr.id = pull_request_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1
      from public.pull_requests pr
      join public.project_collaborators c on c.project_id = pr.project_id
      where pr.id = pull_request_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "Maintainers can manage PR assignments" on public.pull_request_reviewer_assignments;
create policy "Maintainers can manage PR assignments"
  on public.pull_request_reviewer_assignments for all
  using (
    exists (
      select 1
      from public.pull_requests pr
      join public.projects p on p.id = pr.project_id
      where pr.id = pull_request_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1
      from public.pull_requests pr
      join public.project_collaborators c on c.project_id = pr.project_id
      where pr.id = pull_request_id
        and c.user_id = auth.uid()
        and c.role in ('maintainer')
    )
  )
  with check (
    assigned_by = auth.uid()
    and (
      exists (
        select 1
        from public.pull_requests pr
        join public.projects p on p.id = pr.project_id
        where pr.id = pull_request_id and p.owner_id = auth.uid()
      )
      or exists (
        select 1
        from public.pull_requests pr
        join public.project_collaborators c on c.project_id = pr.project_id
        where pr.id = pull_request_id
          and c.user_id = auth.uid()
          and c.role in ('maintainer')
      )
    )
  );


-- ---------------------------------------------------------------------------
-- >>> 20260331183000_add_pull_request_checks.sql
-- ---------------------------------------------------------------------------
-- PR checks: format-aware merge gating for 2D/3D workflows.

create table if not exists public.pull_request_checks (
  id uuid primary key default gen_random_uuid(),
  pull_request_id uuid not null references public.pull_requests(id) on delete cascade,
  check_name text not null,
  status text not null check (status in ('pass', 'warn', 'fail')),
  severity text not null default 'warning' check (severity in ('info', 'warning', 'error')),
  summary text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_pr_checks_pr_created
  on public.pull_request_checks(pull_request_id, created_at desc);

alter table public.pull_request_checks enable row level security;

drop policy if exists "Users with project access can read PR checks" on public.pull_request_checks;
create policy "Users with project access can read PR checks"
  on public.pull_request_checks for select
  using (
    exists (
      select 1
      from public.pull_requests pr
      join public.projects p on p.id = pr.project_id
      where pr.id = pull_request_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1
      from public.pull_requests pr
      join public.project_collaborators c on c.project_id = pr.project_id
      where pr.id = pull_request_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "Maintainers can manage PR checks" on public.pull_request_checks;
create policy "Maintainers can manage PR checks"
  on public.pull_request_checks for all
  using (
    exists (
      select 1
      from public.pull_requests pr
      join public.projects p on p.id = pr.project_id
      where pr.id = pull_request_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1
      from public.pull_requests pr
      join public.project_collaborators c on c.project_id = pr.project_id
      where pr.id = pull_request_id
        and c.user_id = auth.uid()
        and c.role in ('maintainer')
    )
  )
  with check (
    exists (
      select 1
      from public.pull_requests pr
      join public.projects p on p.id = pr.project_id
      where pr.id = pull_request_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1
      from public.pull_requests pr
      join public.project_collaborators c on c.project_id = pr.project_id
      where pr.id = pull_request_id
        and c.user_id = auth.uid()
        and c.role in ('maintainer')
    )
  );


-- ---------------------------------------------------------------------------
-- >>> 20260331190000_add_ooo_events_replay.sql
-- ---------------------------------------------------------------------------
-- OOO Event Schema v1: event backbone for time-machine replay.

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

drop policy if exists "Users can read own ooo events" on public.ooo_events;
create policy "Users can read own ooo events"
  on public.ooo_events for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid()
          )
        )
    )
  );

drop policy if exists "Users with project access can insert ooo events" on public.ooo_events;
create policy "Users with project access can insert ooo events"
  on public.ooo_events for insert
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id
              and c.user_id = auth.uid()
              and c.role in ('maintainer','reviewer','contributor')
          )
        )
    )
  );


-- ---------------------------------------------------------------------------
-- >>> 20260331191500_fix_project_collaborators_rls_recursion.sql
-- ---------------------------------------------------------------------------
-- Fix RLS recursion on project_collaborators:
-- previous select policy queried project_collaborators inside its own USING clause.

alter table public.project_collaborators enable row level security;

drop policy if exists "Users can read project collaborators with access" on public.project_collaborators;
create policy "Users can read project collaborators with access"
  on public.project_collaborators for select
  using (
    -- project owners can read collaborator rows
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
    -- collaborators can always read their own collaborator membership row
    or user_id = auth.uid()
  );


-- ---------------------------------------------------------------------------
-- >>> 20260331193500_add_project_settings_controls.sql
-- ---------------------------------------------------------------------------
create table if not exists public.project_settings (
  project_id uuid primary key references public.projects(id) on delete cascade,
  default_branch text not null default 'main',
  branch_protection_enabled boolean not null default false,

  release_immutability boolean not null default false,

  feature_wiki boolean not null default false,
  feature_issues boolean not null default true,
  feature_projects boolean not null default true,
  feature_pull_requests boolean not null default true,
  feature_discussions boolean not null default false,
  feature_sponsorships boolean not null default false,

  allow_merge_commit boolean not null default true,
  allow_squash_merge boolean not null default true,
  allow_rebase_merge boolean not null default true,
  always_suggest_update_pr_branches boolean not null default false,
  allow_auto_merge boolean not null default false,
  auto_delete_head_branches boolean not null default false,

  require_signoff_web_commits boolean not null default false,
  allow_commit_comments boolean not null default true,
  include_git_lfs_in_archives boolean not null default false,
  auto_close_issues_with_merged_pr boolean not null default true,

  archived boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_project_settings_updated_at on public.project_settings;
create trigger set_project_settings_updated_at
  before update on public.project_settings
  for each row execute function public.set_updated_at();

alter table public.project_settings enable row level security;

drop policy if exists "Owners can read project settings" on public.project_settings;
create policy "Owners can read project settings"
  on public.project_settings for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Owners can manage project settings" on public.project_settings;
create policy "Owners can manage project settings"
  on public.project_settings for all
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );


-- ---------------------------------------------------------------------------
-- >>> 20260331194000_add_ooo_constraint_review_outcome_contract.sql
-- ---------------------------------------------------------------------------
-- OOO Constraint/Review/Outcome contract for consequence-aware time machine.

alter table public.ooo_events
  add column if not exists confidence_status text not null default 'confirmed'
    check (confidence_status in ('confirmed','inferred','uncertain','conflicting')),
  add column if not exists ambiguity_note text null,
  add column if not exists change_unit_type text null,
  add column if not exists change_unit_label text null;

create table if not exists public.ooo_constraints (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  state_id uuid null references public.states(id) on delete set null,
  constraint_type text not null,
  title text not null,
  description text null,
  value_json jsonb not null default '{}'::jsonb,
  severity text not null default 'medium' check (severity in ('low','medium','high','critical')),
  source text not null default 'human' check (source in ('human','system','agent')),
  active boolean not null default true,
  created_by uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ooo_constraints_project_active
  on public.ooo_constraints(project_id, active, updated_at desc);
create index if not exists idx_ooo_constraints_project_type
  on public.ooo_constraints(project_id, constraint_type, updated_at desc);

create table if not exists public.ooo_event_assessments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  event_id uuid not null references public.ooo_events(id) on delete cascade,
  perspective text not null check (perspective in ('architect','engineer','client','artist','producer','manufacturing','system','agent','other')),
  concern_class text not null check (concern_class in ('aesthetic','functional','performance','cost','manufacturability','emotional','safety','schedule','other')),
  sentiment text not null check (sentiment in ('positive','neutral','negative','mixed')),
  confidence_status text not null default 'inferred' check (confidence_status in ('confirmed','inferred','uncertain','conflicting')),
  summary text not null,
  details jsonb not null default '{}'::jsonb,
  author_user_id uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_ooo_event_assessments_project_event
  on public.ooo_event_assessments(project_id, event_id, created_at desc);

create table if not exists public.ooo_outcomes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  source_event_id uuid null references public.ooo_events(id) on delete set null,
  source_state_id uuid null references public.states(id) on delete set null,
  outcome_type text not null check (outcome_type in ('success','failure','regression','blocked','rollback','adopted','rejected')),
  impact_scope text not null check (impact_scope in ('geometry','performance','cost','schedule','safety','experience','manufacturing','other')),
  severity text not null default 'medium' check (severity in ('low','medium','high','critical')),
  confidence_status text not null default 'inferred' check (confidence_status in ('confirmed','inferred','uncertain','conflicting')),
  summary text not null,
  details jsonb not null default '{}'::jsonb,
  created_by uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_ooo_outcomes_project_created
  on public.ooo_outcomes(project_id, created_at desc);
create index if not exists idx_ooo_outcomes_project_type
  on public.ooo_outcomes(project_id, outcome_type, created_at desc);

create table if not exists public.ooo_narrative_episodes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  start_event_id uuid null references public.ooo_events(id) on delete set null,
  end_event_id uuid null references public.ooo_events(id) on delete set null,
  phase text not null check (phase in ('exploration','convergence','detailing','validation','release','regression')),
  title text not null,
  summary text not null,
  confidence_status text not null default 'inferred' check (confidence_status in ('confirmed','inferred','uncertain','conflicting')),
  created_by uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_ooo_episodes_project_created
  on public.ooo_narrative_episodes(project_id, created_at desc);

alter table public.ooo_constraints enable row level security;
alter table public.ooo_event_assessments enable row level security;
alter table public.ooo_outcomes enable row level security;
alter table public.ooo_narrative_episodes enable row level security;

drop policy if exists "Users can read own ooo constraints" on public.ooo_constraints;
create policy "Users can read own ooo constraints"
  on public.ooo_constraints for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (select 1 from public.project_collaborators c where c.project_id = p.id and c.user_id = auth.uid())
        )
    )
  );

drop policy if exists "Users can write own ooo constraints" on public.ooo_constraints;
create policy "Users can write own ooo constraints"
  on public.ooo_constraints for all
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid() and c.role in ('maintainer','reviewer','contributor')
          )
        )
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid() and c.role in ('maintainer','reviewer','contributor')
          )
        )
    )
  );

drop policy if exists "Users can read own ooo event assessments" on public.ooo_event_assessments;
create policy "Users can read own ooo event assessments"
  on public.ooo_event_assessments for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (select 1 from public.project_collaborators c where c.project_id = p.id and c.user_id = auth.uid())
        )
    )
  );

drop policy if exists "Users can write own ooo event assessments" on public.ooo_event_assessments;
create policy "Users can write own ooo event assessments"
  on public.ooo_event_assessments for all
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid() and c.role in ('maintainer','reviewer','contributor')
          )
        )
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid() and c.role in ('maintainer','reviewer','contributor')
          )
        )
    )
  );

drop policy if exists "Users can read own ooo outcomes" on public.ooo_outcomes;
create policy "Users can read own ooo outcomes"
  on public.ooo_outcomes for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (select 1 from public.project_collaborators c where c.project_id = p.id and c.user_id = auth.uid())
        )
    )
  );

drop policy if exists "Users can write own ooo outcomes" on public.ooo_outcomes;
create policy "Users can write own ooo outcomes"
  on public.ooo_outcomes for all
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid() and c.role in ('maintainer','reviewer','contributor')
          )
        )
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid() and c.role in ('maintainer','reviewer','contributor')
          )
        )
    )
  );

drop policy if exists "Users can read own ooo narrative episodes" on public.ooo_narrative_episodes;
create policy "Users can read own ooo narrative episodes"
  on public.ooo_narrative_episodes for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (select 1 from public.project_collaborators c where c.project_id = p.id and c.user_id = auth.uid())
        )
    )
  );

drop policy if exists "Users can write own ooo narrative episodes" on public.ooo_narrative_episodes;
create policy "Users can write own ooo narrative episodes"
  on public.ooo_narrative_episodes for all
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid() and c.role in ('maintainer','reviewer','contributor')
          )
        )
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid() and c.role in ('maintainer','reviewer','contributor')
          )
        )
    )
  );

drop trigger if exists set_ooo_constraints_updated_at on public.ooo_constraints;
create trigger set_ooo_constraints_updated_at
  before update on public.ooo_constraints
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------------
-- >>> 20260331200500_add_project_settings_automation_controls.sql
-- ---------------------------------------------------------------------------
alter table public.project_settings
  add column if not exists rule_block_main_merges boolean not null default false,
  add column if not exists rule_require_linear_history boolean not null default false,
  add column if not exists actions_policy text not null default 'all',
  add column if not exists actions_require_pinned_sha boolean not null default false,
  add column if not exists actions_artifact_retention_days integer not null default 90,
  add column if not exists actions_allow_fork_pr_workflows boolean not null default false,
  add column if not exists actions_workflow_permissions text not null default 'read',
  add column if not exists actions_can_approve_pull_requests boolean not null default false,
  add column if not exists runners_enabled boolean not null default false,
  add column if not exists oidc_use_default_sub boolean not null default true;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'project_settings_actions_policy_check'
  ) then
    alter table public.project_settings
      add constraint project_settings_actions_policy_check
      check (actions_policy in ('all', 'disabled', 'selected'));
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'project_settings_actions_workflow_permissions_check'
  ) then
    alter table public.project_settings
      add constraint project_settings_actions_workflow_permissions_check
      check (actions_workflow_permissions in ('read', 'read_write'));
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'project_settings_actions_artifact_retention_days_check'
  ) then
    alter table public.project_settings
      add constraint project_settings_actions_artifact_retention_days_check
      check (actions_artifact_retention_days >= 1 and actions_artifact_retention_days <= 400);
  end if;
end $$;


-- ---------------------------------------------------------------------------
-- >>> 20260331210000_add_project_settings_integrations.sql
-- ---------------------------------------------------------------------------
-- GitHub-style integration settings (Models, Webhooks, Environments, Pages, security, secrets metadata, apps, email).

alter table public.project_settings
  add column if not exists models_mode text not null default 'disabled',
  add column if not exists webhooks jsonb not null default '[]'::jsonb,
  add column if not exists deployment_environments jsonb not null default '[]'::jsonb,
  add column if not exists pages_enabled boolean not null default false,
  add column if not exists pages_note text,
  add column if not exists advanced_security jsonb not null default '{}'::jsonb,
  add column if not exists deploy_keys jsonb not null default '[]'::jsonb,
  add column if not exists repository_secrets jsonb not null default '{"actions":[],"codespaces":[],"dependabot":[]}'::jsonb,
  add column if not exists github_apps jsonb not null default '[]'::jsonb,
  add column if not exists email_notifications jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'project_settings_models_mode_check'
  ) then
    alter table public.project_settings
      add constraint project_settings_models_mode_check
      check (models_mode in ('disabled', 'enabled'));
  end if;
end $$;


-- ---------------------------------------------------------------------------
-- >>> 20260331230000_project_settings_rls_read_collaborators_user_preferences.sql
-- ---------------------------------------------------------------------------
-- Allow collaborators to read project_settings (owners still write).
-- Add user_preferences for desktop / account UI (General settings sync).

drop policy if exists "Owners can read project settings" on public.project_settings;
drop policy if exists "Owners can manage project settings" on public.project_settings;

drop policy if exists "Project members can read project settings" on public.project_settings;

create policy "Project members can read project settings"
  on public.project_settings for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_settings.project_id
        and p.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.project_collaborators c
      where c.project_id = project_settings.project_id
        and c.user_id = auth.uid()
    )
  );

drop policy if exists "Owners can insert project settings" on public.project_settings;

create policy "Owners can insert project settings"
  on public.project_settings for insert
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Owners can update project settings" on public.project_settings;

create policy "Owners can update project settings"
  on public.project_settings for update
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

drop policy if exists "Owners can delete project settings" on public.project_settings;

create policy "Owners can delete project settings"
  on public.project_settings for delete
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  );

-- Per-user JSON for desktop General settings (telemetry tier, toggles).

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists set_user_preferences_updated_at on public.user_preferences;
create trigger set_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

alter table public.user_preferences enable row level security;

drop policy if exists "Users read own preferences" on public.user_preferences;
create policy "Users read own preferences"
  on public.user_preferences for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own preferences" on public.user_preferences;
create policy "Users insert own preferences"
  on public.user_preferences for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own preferences" on public.user_preferences;
create policy "Users update own preferences"
  on public.user_preferences for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own preferences" on public.user_preferences;
create policy "Users delete own preferences"
  on public.user_preferences for delete
  using (auth.uid() = user_id);


-- ---------------------------------------------------------------------------
-- >>> 20260401120000_cas_objects_rls_policies.sql
-- ---------------------------------------------------------------------------
-- CAS objects: owner-scoped RLS (commits insert via authenticated user = owner_user_id).
-- Without policies, inserts fail with "new row violates row-level security policy for table cas_objects".

alter table public.cas_objects enable row level security;

drop policy if exists "Users can read own cas_objects" on public.cas_objects;
drop policy if exists "Users can insert own cas_objects" on public.cas_objects;
drop policy if exists "Users can update own cas_objects" on public.cas_objects;
drop policy if exists "Users can delete own cas_objects" on public.cas_objects;

create policy "Users can read own cas_objects"
  on public.cas_objects for select
  using (owner_user_id = auth.uid());

create policy "Users can insert own cas_objects"
  on public.cas_objects for insert
  with check (owner_user_id = auth.uid());

drop policy if exists "Users can update own cas_objects" on public.cas_objects;

create policy "Users can update own cas_objects"
  on public.cas_objects for update
  using (owner_user_id = auth.uid())
  with check (owner_user_id = auth.uid());

drop policy if exists "Users can delete own cas_objects" on public.cas_objects;

create policy "Users can delete own cas_objects"
  on public.cas_objects for delete
  using (owner_user_id = auth.uid());


-- ---------------------------------------------------------------------------
-- >>> 20260401183000_fix_ooo_events_rls_project_collaborators_recursion.sql
-- ---------------------------------------------------------------------------
-- ooo_events INSERT/SELECT policies referenced project_collaborators directly. Evaluating
-- project_collaborators RLS from inside another table's policy can trigger
-- "infinite recursion detected in policy for relation project_collaborators".
-- Helpers run as SECURITY DEFINER (migration role bypasses RLS) so membership checks do not recurse.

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

-- Non-recursive read: owner sees all collaborator rows on their projects; users see their own row.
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


-- ---------------------------------------------------------------------------
-- >>> 20260414120000_state_files_artifact_role_other.sql
-- ---------------------------------------------------------------------------
-- Allow multi-artifact commits (Git-like staging): primary, preview, and additional vault files.

alter table public.state_files
  drop constraint if exists state_files_artifact_role_check;

alter table public.state_files
  add constraint state_files_artifact_role_check
  check (artifact_role in ('primary', 'preview', 'other'));


-- ---------------------------------------------------------------------------
-- >>> 20260603120000_user_profiles_and_moments.sql
-- ---------------------------------------------------------------------------
-- User profiles + portfolio moments (public feed / private studio)

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  handle text not null,
  display_name text not null default '',
  bio text not null default '',
  tagline text not null default '',
  avatar_url text,
  studio_note text not null default '',
  default_vault_visibility text not null default 'private'
    check (default_vault_visibility in ('private', 'unlisted', 'public')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_user_profiles_handle_lower
  on public.user_profiles (lower(handle));

create index if not exists idx_user_profiles_handle
  on public.user_profiles (handle);

create table if not exists public.profile_moments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'live'
    check (kind in ('media', 'project', 'live', 'behind')),
  visibility text not null default 'public'
    check (visibility in ('public', 'private')),
  caption text not null default '',
  project_id uuid references public.projects(id) on delete set null,
  media_path text,
  media_kind text check (media_kind is null or media_kind in ('photo', 'video')),
  created_at timestamptz not null default now()
);

create index if not exists idx_profile_moments_user_created
  on public.profile_moments (user_id, created_at desc);

create index if not exists idx_profile_moments_public
  on public.profile_moments (user_id, visibility, created_at desc);

alter table public.user_profiles enable row level security;
alter table public.profile_moments enable row level security;

drop policy if exists "Users read own profile" on public.user_profiles;

create policy "Users read own profile"
  on public.user_profiles for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own profile" on public.user_profiles;

create policy "Users insert own profile"
  on public.user_profiles for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own profile" on public.user_profiles;

create policy "Users update own profile"
  on public.user_profiles for update
  using (auth.uid() = user_id);

drop policy if exists "Users read own moments" on public.profile_moments;

create policy "Users read own moments"
  on public.profile_moments for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own moments" on public.profile_moments;

create policy "Users insert own moments"
  on public.profile_moments for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own moments" on public.profile_moments;

create policy "Users update own moments"
  on public.profile_moments for update
  using (auth.uid() = user_id);

drop policy if exists "Users delete own moments" on public.profile_moments;

create policy "Users delete own moments"
  on public.profile_moments for delete
  using (auth.uid() = user_id);

drop trigger if exists set_user_profiles_updated_at on public.user_profiles;
create trigger set_user_profiles_updated_at
  before update on public.user_profiles
  for each row execute function public.set_updated_at();

insert into storage.buckets (id, name, public)
select 'moment-media', 'moment-media', false
where not exists (
  select 1 from storage.buckets where id = 'moment-media'
);

drop policy if exists "Users can read own moment media" on storage.objects;
drop policy if exists "Users can insert own moment media" on storage.objects;
drop policy if exists "Users can update own moment media" on storage.objects;
drop policy if exists "Users can delete own moment media" on storage.objects;

create policy "Users can read own moment media"
  on storage.objects for select
  using (
    bucket_id = 'moment-media'
    and split_part(name, '/', 1) = auth.uid()::text
  );

drop policy if exists "Users can insert own moment media" on storage.objects;

create policy "Users can insert own moment media"
  on storage.objects for insert
  with check (
    bucket_id = 'moment-media'
    and split_part(name, '/', 1) = auth.uid()::text
  );

drop policy if exists "Users can update own moment media" on storage.objects;

create policy "Users can update own moment media"
  on storage.objects for update
  using (
    bucket_id = 'moment-media'
    and split_part(name, '/', 1) = auth.uid()::text
  );

drop policy if exists "Users can delete own moment media" on storage.objects;

create policy "Users can delete own moment media"
  on storage.objects for delete
  using (
    bucket_id = 'moment-media'
    and split_part(name, '/', 1) = auth.uid()::text
  );


-- ---------------------------------------------------------------------------
-- >>> 20260614130000_invite_complimentary.sql
-- ---------------------------------------------------------------------------
-- Complimentary invite codes (bypass Stripe for internal / QA testing).
-- See PAYMENT-BETA.md

alter table public.invite_codes
  add column if not exists complimentary boolean not null default false;

alter table public.invite_codes
  add column if not exists reusable boolean not null default false;

-- Owner test bypass â€” also set ESI_BETA_COMPLIMENTARY_CODES=ESI-PILOT-TEST in Vercel for env-only use.
insert into public.invite_codes (code, cohort_id, note, complimentary, reusable)
values (
  'ESI-PILOT-TEST',
  'internal',
  'Pilot test bypass â€” no Stripe charge; reusable for payment-connection QA',
  true,
  true
)
on conflict (code) do update
set
  complimentary = excluded.complimentary,
  reusable = excluded.reusable,
  note = excluded.note;


-- ---------------------------------------------------------------------------
-- >>> 20260614140000_waitlist_signups.sql
-- ---------------------------------------------------------------------------
-- Plan waitlist signups (Pro+, Plus, Teams, Enterprise).

create table if not exists public.waitlist_signups (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  tier text not null,
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint waitlist_signups_email_tier_unique unique (email, tier)
);

create index if not exists idx_waitlist_signups_tier on public.waitlist_signups (tier, created_at desc);

alter table public.waitlist_signups enable row level security;

-- Inserts via service role / API only.


-- ---------------------------------------------------------------------------
-- >>> 20260617120000_paid_beta.sql
-- ---------------------------------------------------------------------------
-- Paid beta: invite codes, Stripe subscriptions, product analytics.
-- See ooo/docs/esi-paid-beta-launch.md

-- ---------------------------------------------------------------------------
-- Invite codes (admin-created; redeemed once at checkout)
-- ---------------------------------------------------------------------------
create table if not exists public.invite_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  cohort_id text,
  note text,
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint invite_codes_code_unique unique (code)
);

create index if not exists idx_invite_codes_code on public.invite_codes (lower(code));
create index if not exists idx_invite_codes_cohort on public.invite_codes (cohort_id);

alter table public.invite_codes enable row level security;

-- No direct client access; server uses service role for validate/redeem.

-- ---------------------------------------------------------------------------
-- User subscriptions (mirrors Stripe webhook state)
-- ---------------------------------------------------------------------------
create table if not exists public.user_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text,
  stripe_subscription_id text,
  status text not null default 'incomplete',
  current_period_end timestamptz,
  invite_code_id uuid references public.invite_codes(id) on delete set null,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_subscriptions_stripe_customer_unique unique (stripe_customer_id),
  constraint user_subscriptions_stripe_subscription_unique unique (stripe_subscription_id)
);

create index if not exists idx_user_subscriptions_status on public.user_subscriptions (status);

alter table public.user_subscriptions enable row level security;

drop policy if exists "Users can read own subscription" on public.user_subscriptions;
create policy "Users can read own subscription"
  on public.user_subscriptions for select
  using (auth.uid() = user_id);

-- Inserts/updates via service role (webhooks) only.

-- ---------------------------------------------------------------------------
-- Analytics events (no mesh / record bodies)
-- ---------------------------------------------------------------------------
create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  event text not null,
  props jsonb not null default '{}'::jsonb,
  cohort_id text,
  invite_code_id uuid references public.invite_codes(id) on delete set null,
  subscription_status text,
  connector text,
  created_at timestamptz not null default now()
);

create index if not exists idx_analytics_events_user on public.analytics_events (user_id, created_at desc);
create index if not exists idx_analytics_events_event on public.analytics_events (event, created_at desc);
create index if not exists idx_analytics_events_created on public.analytics_events (created_at desc);

alter table public.analytics_events enable row level security;

drop policy if exists "Users can insert own analytics events" on public.analytics_events;
create policy "Users can insert own analytics events"
  on public.analytics_events for insert
  with check (auth.uid() = user_id);

-- Reads: service role / admin dashboard only.


-- ---------------------------------------------------------------------------
-- >>> 20260618120000_landing_analytics.sql
-- ---------------------------------------------------------------------------
-- Landing page analytics: anonymous visitor movement, admin-read only.
-- No PII in props; service role inserts from /api/analytics/landing.

create table if not exists public.landing_analytics_events (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null,
  session_id text not null,
  user_id uuid references auth.users(id) on delete set null,
  event text not null,
  section text,
  path text,
  props jsonb not null default '{}'::jsonb,
  referrer_host text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  theme text,
  viewport_w smallint,
  created_at timestamptz not null default now(),
  constraint landing_analytics_visitor_id_len check (char_length(visitor_id) <= 64),
  constraint landing_analytics_session_id_len check (char_length(session_id) <= 64),
  constraint landing_analytics_event_len check (char_length(event) <= 128),
  constraint landing_analytics_section_len check (section is null or char_length(section) <= 64),
  constraint landing_analytics_path_len check (path is null or char_length(path) <= 512)
);

create index if not exists idx_landing_analytics_created
  on public.landing_analytics_events (created_at desc);

create index if not exists idx_landing_analytics_event_created
  on public.landing_analytics_events (event, created_at desc);

create index if not exists idx_landing_analytics_section_created
  on public.landing_analytics_events (section, created_at desc)
  where section is not null;

create index if not exists idx_landing_analytics_visitor_created
  on public.landing_analytics_events (visitor_id, created_at desc);

create index if not exists idx_landing_analytics_session_created
  on public.landing_analytics_events (session_id, created_at desc);

alter table public.landing_analytics_events enable row level security;

-- No client policies: inserts and reads use service role from API routes only.


-- ---------------------------------------------------------------------------
-- >>> 20260618120000_ooo_connect.sql
-- ---------------------------------------------------------------------------
-- OOO â†” Esi: same memory online and in Rhino (collaborators, forks, Time Machine).
-- See ooo/docs/esi-ooo-connect-plan.md

-- Maps OOO vault_id (proj_â€¦) â†’ Esi project UUID (one canonical link per vault).
create table if not exists public.ooo_vault_links (
  vault_id text primary key,
  esi_project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  fork_parent_vault_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ooo_vault_links_project_unique unique (esi_project_id)
);

create index if not exists idx_ooo_vault_links_owner on public.ooo_vault_links (owner_id);
create index if not exists idx_ooo_vault_links_fork on public.ooo_vault_links (fork_parent_vault_id);

alter table public.ooo_vault_links enable row level security;

drop policy if exists "Owners read own vault links" on public.ooo_vault_links;
create policy "Owners read own vault links"
  on public.ooo_vault_links for select
  using (auth.uid() = owner_id);

-- Branch / timeline labels for Time Machine lanes.
create table if not exists public.ooo_timeline_lanes (
  vault_id text not null,
  timeline_id text not null,
  label text not null,
  updated_at timestamptz not null default now(),
  primary key (vault_id, timeline_id)
);

alter table public.ooo_timeline_lanes enable row level security;

drop policy if exists "Read lanes for owned vaults" on public.ooo_timeline_lanes;
create policy "Read lanes for owned vaults"
  on public.ooo_timeline_lanes for select
  using (
    exists (
      select 1 from public.ooo_vault_links v
      where v.vault_id = ooo_timeline_lanes.vault_id and v.owner_id = auth.uid()
    )
  );

-- Mirror of OOO records â†’ Esi Timeline / Time Machine (no geometry bytes).
create table if not exists public.ooo_moments (
  id uuid primary key default gen_random_uuid(),
  vault_id text not null,
  record_id text not null,
  timeline_id text not null default 'tl_main',
  label text,
  actor text,
  command text,
  branch_label text,
  owner_id uuid references auth.users(id) on delete set null,
  recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint ooo_moments_vault_record_unique unique (vault_id, record_id)
);

create index if not exists idx_ooo_moments_vault on public.ooo_moments (vault_id, recorded_at desc);
create index if not exists idx_ooo_moments_timeline on public.ooo_moments (vault_id, timeline_id, recorded_at desc);
create index if not exists idx_ooo_moments_owner on public.ooo_moments (owner_id, recorded_at desc);

alter table public.ooo_moments enable row level security;

drop policy if exists "Read moments for linked vaults" on public.ooo_moments;
create policy "Read moments for linked vaults"
  on public.ooo_moments for select
  using (
    exists (
      select 1 from public.ooo_vault_links v
      where v.vault_id = ooo_moments.vault_id and v.owner_id = auth.uid()
    )
  );

drop policy if exists "Insert moments for linked vaults" on public.ooo_moments;
create policy "Insert moments for linked vaults"
  on public.ooo_moments for insert
  with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.ooo_vault_links v
      where v.vault_id = ooo_moments.vault_id and v.owner_id = auth.uid()
    )
  );


-- ---------------------------------------------------------------------------
-- >>> 20260618130000_team_content_publishing.sql
-- ---------------------------------------------------------------------------
-- Admin-published changelog + team news (replaces static-only copy when rows exist).

create table if not exists public.esi_changelog_entries (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  era text not null default 'Now',
  date date not null default current_date,
  date_label text not null,
  title text not null,
  teaser text not null default '',
  what_it_is text not null default '',
  how_to_use jsonb not null default '[]'::jsonb,
  published boolean not null default false,
  sort_order int not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint esi_changelog_entries_slug_unique unique (slug),
  constraint esi_changelog_entries_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

create index if not exists idx_esi_changelog_published
  on public.esi_changelog_entries (published, date desc);

create table if not exists public.esi_team_news_entries (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  tag text not null default 'Community',
  date date not null default current_date,
  date_label text not null,
  title text not null,
  teaser text not null default '',
  thoughts jsonb not null default '[]'::jsonb,
  building jsonb,
  community text,
  published boolean not null default false,
  sort_order int not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint esi_team_news_entries_slug_unique unique (slug),
  constraint esi_team_news_entries_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

create index if not exists idx_esi_team_news_published
  on public.esi_team_news_entries (published, date desc);

alter table public.esi_changelog_entries enable row level security;
alter table public.esi_team_news_entries enable row level security;

-- Reads/writes via service role API routes only.


-- ---------------------------------------------------------------------------
-- >>> 20260623150000_beta_code_requests.sql
-- ---------------------------------------------------------------------------
-- Pro beta invite code requests (from waitlist / marketing).

create table if not exists public.beta_code_requests (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint beta_code_requests_email_unique unique (email)
);

create index if not exists idx_beta_code_requests_created on public.beta_code_requests (created_at desc);

alter table public.beta_code_requests enable row level security;


-- ---------------------------------------------------------------------------
-- >>> 20260628120000_beta_requests_admin.sql
-- ---------------------------------------------------------------------------
-- Admin beta acceptance: status tracking + invite assignment + email audit.

alter table public.beta_code_requests
  add column if not exists status text not null default 'pending';

alter table public.beta_code_requests
  drop constraint if exists beta_code_requests_status_check;

alter table public.beta_code_requests
  add constraint beta_code_requests_status_check
  check (status in ('pending', 'accepted', 'rejected'));

alter table public.beta_code_requests
  add column if not exists invite_code_id uuid references public.invite_codes(id) on delete set null;

alter table public.beta_code_requests
  add column if not exists processed_at timestamptz;

alter table public.beta_code_requests
  add column if not exists processed_by uuid references auth.users(id) on delete set null;

alter table public.beta_code_requests
  add column if not exists email_sent_at timestamptz;

alter table public.beta_code_requests
  add column if not exists admin_notes text;

create index if not exists idx_beta_code_requests_status
  on public.beta_code_requests (status, created_at desc);

create index if not exists idx_invite_codes_unassigned
  on public.invite_codes (cohort_id, created_at)
  where redeemed_by is null and revoked_at is null;


-- ---------------------------------------------------------------------------
-- >>> 20260628140000_beta_requests_calendly.sql
-- ---------------------------------------------------------------------------
-- Track Calendly booking on beta applications.

alter table public.beta_code_requests
  add column if not exists intro_call_booked_at timestamptz;

alter table public.beta_code_requests
  add column if not exists calendly_event_uri text;


-- ---------------------------------------------------------------------------
-- >>> 20260628160000_beta_intro_bookings.sql
-- ---------------------------------------------------------------------------
-- In-house beta intro call bookings (replaces Calendly).

create table if not exists public.beta_intro_bookings (
  id uuid primary key default gen_random_uuid(),
  host_email text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  applicant_email text not null,
  status text not null default 'confirmed',
  created_at timestamptz not null default now(),
  constraint beta_intro_bookings_status_check check (status in ('confirmed', 'cancelled')),
  constraint beta_intro_bookings_host_starts_unique unique (host_email, starts_at)
);

create index if not exists idx_beta_intro_bookings_starts
  on public.beta_intro_bookings (starts_at);

create index if not exists idx_beta_intro_bookings_applicant
  on public.beta_intro_bookings (applicant_email);

alter table public.beta_intro_bookings enable row level security;

alter table public.beta_code_requests
  add column if not exists intro_booking_id uuid references public.beta_intro_bookings (id) on delete set null;

alter table public.beta_code_requests
  add column if not exists intro_host_email text;


-- ---------------------------------------------------------------------------
-- >>> 20260630140000_app_analytics_team_admins.sql
-- ---------------------------------------------------------------------------
-- App surface page views (pricing, dashboard, studio, etc.) + DB-managed admin roster.

create table if not exists public.app_page_views (
  id uuid primary key default gen_random_uuid(),
  visitor_id text,
  session_id text not null,
  user_id uuid references auth.users(id) on delete set null,
  path text not null,
  surface text not null,
  feature text,
  referrer_host text,
  theme text,
  viewport_w smallint,
  created_at timestamptz not null default now(),
  constraint app_page_views_session_len check (char_length(session_id) <= 64),
  constraint app_page_views_path_len check (char_length(path) <= 512),
  constraint app_page_views_surface_len check (char_length(surface) <= 64)
);

create index if not exists idx_app_page_views_created
  on public.app_page_views (created_at desc);

create index if not exists idx_app_page_views_surface_created
  on public.app_page_views (surface, created_at desc);

create index if not exists idx_app_page_views_path_created
  on public.app_page_views (path, created_at desc);

alter table public.app_page_views enable row level security;

-- Additional admin emails (OG list stays in ESI_ADMIN_EMAILS env).
create table if not exists public.esi_team_admins (
  email text primary key,
  added_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint esi_team_admins_email_format check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

create index if not exists idx_esi_team_admins_created
  on public.esi_team_admins (created_at desc);

alter table public.esi_team_admins enable row level security;


-- ---------------------------------------------------------------------------
-- >>> 20260630160000_beta_community.sql
-- ---------------------------------------------------------------------------
-- Beta Lounge: community threads, replies, and office-hour bookings for active beta members.

create table if not exists public.beta_lounge_threads (
  id uuid primary key default gen_random_uuid(),
  author_user_id uuid not null references auth.users(id) on delete cascade,
  author_email text not null,
  kind text not null default 'general',
  title text not null,
  body text not null,
  status text not null default 'open',
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null,
  reply_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint beta_lounge_threads_kind_check check (kind in ('bug', 'access', 'howto', 'general')),
  constraint beta_lounge_threads_status_check check (status in ('open', 'resolved')),
  constraint beta_lounge_threads_title_len check (char_length(title) <= 200),
  constraint beta_lounge_threads_body_len check (char_length(body) <= 8000)
);

create index if not exists idx_beta_lounge_threads_created
  on public.beta_lounge_threads (created_at desc);

create index if not exists idx_beta_lounge_threads_status_created
  on public.beta_lounge_threads (status, created_at desc);

create index if not exists idx_beta_lounge_threads_kind_created
  on public.beta_lounge_threads (kind, created_at desc);

create table if not exists public.beta_lounge_replies (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.beta_lounge_threads(id) on delete cascade,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  author_email text not null,
  body text not null,
  is_staff boolean not null default false,
  created_at timestamptz not null default now(),
  constraint beta_lounge_replies_body_len check (char_length(body) <= 4000)
);

create index if not exists idx_beta_lounge_replies_thread_created
  on public.beta_lounge_replies (thread_id, created_at asc);

alter table public.beta_lounge_threads enable row level security;
alter table public.beta_lounge_replies enable row level security;

-- Office hours reuse intro booking slots; distinguish applicant intro vs member help.
alter table public.beta_intro_bookings
  add column if not exists booking_kind text not null default 'intro';

alter table public.beta_intro_bookings
  add column if not exists member_user_id uuid references auth.users(id) on delete set null;

alter table public.beta_intro_bookings
  drop constraint if exists beta_intro_bookings_status_check;

alter table public.beta_intro_bookings
  add constraint beta_intro_bookings_status_check check (status in ('confirmed', 'cancelled'));

alter table public.beta_intro_bookings
  drop constraint if exists beta_intro_bookings_kind_check;

alter table public.beta_intro_bookings
  add constraint beta_intro_bookings_kind_check check (booking_kind in ('intro', 'office'));


-- ---------------------------------------------------------------------------
-- >>> 20260630180000_beta_host_calendar_prep.sql
-- ---------------------------------------------------------------------------
-- Host calendar prep + ICS subscription tokens for team leads.

create table if not exists public.beta_host_calendar_tokens (
  host_email text primary key,
  token text not null unique,
  created_at timestamptz not null default now(),
  constraint beta_host_calendar_tokens_email_format check (host_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

create table if not exists public.beta_booking_prep (
  booking_id uuid primary key references public.beta_intro_bookings(id) on delete cascade,
  host_email text not null,
  checklist jsonb not null default '[]'::jsonb,
  host_notes text not null default '',
  member_context jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists idx_beta_booking_prep_host
  on public.beta_booking_prep (host_email);

alter table public.beta_host_calendar_tokens enable row level security;
alter table public.beta_booking_prep enable row level security;

-- Allow announcements channel for staff broadcasts.
alter table public.beta_lounge_threads drop constraint if exists beta_lounge_threads_kind_check;
alter table public.beta_lounge_threads
  add constraint beta_lounge_threads_kind_check
  check (kind in ('bug', 'access', 'howto', 'general', 'announcements'));


-- ---------------------------------------------------------------------------
-- >>> 20260631180000_team_chat.sql
-- ---------------------------------------------------------------------------
-- Internal team chat for admin console (not visible to beta engineers).

create table if not exists public.esi_team_chat_messages (
  id uuid primary key default gen_random_uuid(),
  channel text not null,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  author_email text not null,
  body text not null,
  parent_id uuid references public.esi_team_chat_messages(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint esi_team_chat_channel_check check (channel in ('general', 'beta', 'product', 'ops')),
  constraint esi_team_chat_body_len check (char_length(body) <= 8000)
);

create index if not exists idx_esi_team_chat_channel_created
  on public.esi_team_chat_messages (channel, created_at asc);

create index if not exists idx_esi_team_chat_parent
  on public.esi_team_chat_messages (parent_id, created_at asc)
  where parent_id is not null;

alter table public.esi_team_chat_messages enable row level security;


-- ---------------------------------------------------------------------------
-- >>> 20260701120000_team_chat_dms_pins.sql
-- ---------------------------------------------------------------------------
-- Team chat: DMs, relaxed channel keys, pinned messages.

alter table public.esi_team_chat_messages
  drop constraint if exists esi_team_chat_channel_check;

create table if not exists public.esi_team_chat_dm_threads (
  id uuid primary key default gen_random_uuid(),
  email_a text not null,
  email_b text not null,
  created_at timestamptz not null default now(),
  constraint esi_team_chat_dm_emails_ordered check (email_a < email_b),
  constraint esi_team_chat_dm_unique unique (email_a, email_b)
);

create index if not exists idx_esi_team_chat_dm_email_a on public.esi_team_chat_dm_threads (email_a);
create index if not exists idx_esi_team_chat_dm_email_b on public.esi_team_chat_dm_threads (email_b);

create table if not exists public.esi_team_chat_pins (
  id uuid primary key default gen_random_uuid(),
  channel text not null,
  message_id uuid not null references public.esi_team_chat_messages(id) on delete cascade,
  pinned_by_email text not null,
  created_at timestamptz not null default now(),
  constraint esi_team_chat_pins_unique unique (channel, message_id)
);

create index if not exists idx_esi_team_chat_pins_channel
  on public.esi_team_chat_pins (channel, created_at desc);

alter table public.esi_team_chat_dm_threads enable row level security;
alter table public.esi_team_chat_pins enable row level security;


-- ---------------------------------------------------------------------------
-- >>> 20260701140000_chat_channels_dms.sql
-- ---------------------------------------------------------------------------
-- Custom channels + DMs for Beta Lounge; custom channels for Team chat.

create table if not exists public.beta_lounge_custom_channels (
  slug text primary key,
  label text not null,
  description text not null default '',
  created_by_email text not null,
  created_at timestamptz not null default now(),
  constraint beta_lounge_custom_slug_len check (char_length(slug) between 2 and 48),
  constraint beta_lounge_custom_label_len check (char_length(label) between 2 and 64)
);

create table if not exists public.beta_lounge_dm_threads (
  id uuid primary key default gen_random_uuid(),
  email_a text not null,
  email_b text not null,
  created_at timestamptz not null default now(),
  constraint beta_lounge_dm_emails_ordered check (email_a < email_b),
  constraint beta_lounge_dm_unique unique (email_a, email_b)
);

create table if not exists public.beta_lounge_dm_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.beta_lounge_dm_threads(id) on delete cascade,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  author_email text not null,
  body text not null,
  parent_id uuid references public.beta_lounge_dm_messages(id) on delete cascade,
  is_staff boolean not null default false,
  created_at timestamptz not null default now(),
  constraint beta_lounge_dm_body_len check (char_length(body) <= 4000)
);

create index if not exists idx_beta_lounge_dm_messages_thread
  on public.beta_lounge_dm_messages (thread_id, created_at asc);

create table if not exists public.esi_team_chat_custom_channels (
  slug text primary key,
  label text not null,
  description text not null default '',
  created_by_email text not null,
  created_at timestamptz not null default now(),
  constraint esi_team_custom_slug_len check (char_length(slug) between 2 and 48)
);

alter table public.beta_lounge_threads
  drop constraint if exists beta_lounge_threads_kind_check;

alter table public.beta_lounge_custom_channels enable row level security;
alter table public.beta_lounge_dm_threads enable row level security;
alter table public.beta_lounge_dm_messages enable row level security;
alter table public.esi_team_chat_custom_channels enable row level security;


-- ---------------------------------------------------------------------------
-- >>> 20260701190000_chat_mentions_read_state.sql
-- ---------------------------------------------------------------------------
-- @mentions + read cursors for Beta Lounge and Team chat.

create table if not exists public.esi_chat_mentions (
  id uuid primary key default gen_random_uuid(),
  surface text not null check (surface in ('beta_lounge', 'team_chat')),
  message_id text not null,
  feed_key text not null,
  mentioned_email text not null,
  author_email text not null,
  body_preview text not null default '',
  created_at timestamptz not null default now(),
  constraint esi_chat_mentions_preview_len check (char_length(body_preview) <= 200)
);

create index if not exists idx_esi_chat_mentions_recipient
  on public.esi_chat_mentions (mentioned_email, created_at desc);

create index if not exists idx_esi_chat_mentions_feed
  on public.esi_chat_mentions (surface, feed_key, created_at desc);

create table if not exists public.esi_chat_read_cursors (
  user_email text not null,
  surface text not null check (surface in ('beta_lounge', 'team_chat')),
  feed_key text not null,
  last_read_at timestamptz not null default now(),
  primary key (user_email, surface, feed_key)
);

alter table public.esi_chat_mentions enable row level security;
alter table public.esi_chat_read_cursors enable row level security;


-- ---------------------------------------------------------------------------
-- >>> 20260702120000_esi_profiles.sql
-- ---------------------------------------------------------------------------
-- Public profiles + portfolio moments (Free tier).

create table if not exists esi_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  handle text not null,
  display_name text not null default '',
  bio text not null default '',
  tagline text not null default '',
  avatar_url text,
  studio_note text not null default '',
  default_vault_visibility text not null default 'private'
    check (default_vault_visibility in ('private', 'unlisted', 'public')),
  onboarding_complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists esi_profiles_handle_unique on esi_profiles (lower(handle));

create index if not exists esi_profiles_explore_idx
  on esi_profiles (onboarding_complete, updated_at desc)
  where onboarding_complete = true;

create table if not exists esi_profile_moments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null default 'media'
    check (kind in ('media', 'project', 'live', 'behind')),
  visibility text not null default 'public'
    check (visibility in ('public', 'private')),
  caption text not null default '',
  project_id uuid references projects (id) on delete set null,
  media_url text,
  media_kind text check (media_kind is null or media_kind in ('photo', 'video')),
  created_at timestamptz not null default now()
);

create index if not exists esi_profile_moments_user_idx
  on esi_profile_moments (user_id, created_at desc);

alter table esi_profiles enable row level security;
alter table esi_profile_moments enable row level security;

drop policy if exists "esi_profiles_owner_all" on public.esi_profiles;

create policy esi_profiles_owner_all on esi_profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "esi_profiles_public_read" on public.esi_profiles;

create policy esi_profiles_public_read on esi_profiles
  for select using (onboarding_complete = true);

drop policy if exists "esi_profile_moments_owner_all" on public.esi_profile_moments;

create policy esi_profile_moments_owner_all on esi_profile_moments
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "esi_profile_moments_public_read" on public.esi_profile_moments;

create policy esi_profile_moments_public_read on esi_profile_moments
  for select using (
    visibility = 'public'
    and exists (
      select 1 from esi_profiles p
      where p.user_id = esi_profile_moments.user_id
        and p.onboarding_complete = true
    )
  );


-- ---------------------------------------------------------------------------
-- >>> 20260703120000_esi_profile_pulse_public.sql
-- ---------------------------------------------------------------------------
-- Optional public pulse on designer profiles.

alter table esi_profiles
  add column if not exists pulse_public boolean not null default false;


-- ---------------------------------------------------------------------------
-- >>> 20260704120000_profile_pulse_note_framing.sql
-- ---------------------------------------------------------------------------
-- Pulse custom copy + image framing for profile and feed media.

alter table esi_profiles
  add column if not exists pulse_note text not null default '',
  add column if not exists avatar_object_position text not null default '50% 50%';

alter table esi_profile_moments
  add column if not exists media_object_position text not null default '50% 50%';


-- ---------------------------------------------------------------------------
-- >>> 20260705120000_ooo_chronicle_client_event_id.sql
-- ---------------------------------------------------------------------------
-- Idempotent OOO history ingest from Rhino/desktop (same vault.id on any PC).

alter table public.ooo_events
  add column if not exists client_event_id text null;

create unique index if not exists idx_ooo_events_project_client_event
  on public.ooo_events (project_id, client_event_id)
  where client_event_id is not null;

comment on column public.ooo_events.client_event_id is
  'Stable id from Rhino OOO History row â€” dedupes reconnect / multi-PC sync for the same vault.id';


-- ---------------------------------------------------------------------------
-- >>> 20260709120000_mist_vault_collaborator_acl.sql
-- ---------------------------------------------------------------------------
-- Mist Phase 4: collaborators can read vault links + moments (same vault_id).
-- Uses existing user_can_access_project_ooo() to avoid project_collaborators RLS recursion.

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

-- End of full parity catch-up. Run schema-parity-inventory.sql next to verify.
