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

