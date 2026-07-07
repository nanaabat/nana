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

