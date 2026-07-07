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

