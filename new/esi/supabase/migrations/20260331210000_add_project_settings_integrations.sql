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
