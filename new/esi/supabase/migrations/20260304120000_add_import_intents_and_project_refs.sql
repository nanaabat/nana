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

create policy "Users can insert own project commit intents"
  on public.project_commit_intents for insert
  with check (
    created_by = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  );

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
