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

create policy "Users can insert own state storage"
  on storage.objects for insert
  with check (
    bucket_id = 'state-files'
    and split_part(name, '/', 1) = auth.uid()::text
  );

create policy "Users can update own state storage"
  on storage.objects for update
  using (
    bucket_id = 'state-files'
    and split_part(name, '/', 1) = auth.uid()::text
  );

create policy "Users can delete own state storage"
  on storage.objects for delete
  using (
    bucket_id = 'state-files'
    and split_part(name, '/', 1) = auth.uid()::text
  );
