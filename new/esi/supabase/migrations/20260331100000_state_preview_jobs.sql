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
