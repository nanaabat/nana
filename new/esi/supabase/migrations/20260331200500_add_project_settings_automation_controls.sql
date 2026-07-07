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
