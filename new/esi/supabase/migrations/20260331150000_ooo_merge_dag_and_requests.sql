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

