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

