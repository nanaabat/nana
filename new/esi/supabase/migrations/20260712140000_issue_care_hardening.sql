-- Issue Care hardening: engagement indexes, rollup cache, admin access audit,
-- optional per-admin capability overrides.

-- Indexes for engagement fan-out (user-keyed analytics)
create index if not exists idx_analytics_events_user_created
  on public.analytics_events (user_id, created_at desc);

create index if not exists idx_app_page_views_user_created
  on public.app_page_views (user_id, created_at desc);

create index if not exists idx_ooo_moments_owner_recorded
  on public.ooo_moments (owner_id, recorded_at desc);

create index if not exists idx_projects_owner_id
  on public.projects (owner_id);

create index if not exists idx_beta_lounge_threads_author_email
  on public.beta_lounge_threads (author_email);

create index if not exists idx_beta_lounge_replies_author_email
  on public.beta_lounge_replies (author_email);

create index if not exists idx_program_issues_reporter_created
  on public.program_issues (reporter_email, created_at desc);

create index if not exists idx_program_prompt_sends_email_created
  on public.program_prompt_sends (email, created_at desc);

-- Cached engagement payloads (refreshed by service role / admin GET)
create table if not exists public.beta_engagement_snapshots (
  email text primary key,
  payload jsonb not null default '{}'::jsonb,
  refreshed_at timestamptz not null default now()
);

create index if not exists idx_beta_engagement_snapshots_refreshed
  on public.beta_engagement_snapshots (refreshed_at desc);

alter table public.beta_engagement_snapshots enable row level security;

-- Admin access audit for PII-heavy views
create table if not exists public.admin_access_events (
  id uuid primary key default gen_random_uuid(),
  actor_email text not null,
  actor_user_id uuid,
  action text not null,
  resource text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint admin_access_events_action_len check (char_length(action) <= 64),
  constraint admin_access_events_resource_len check (char_length(coalesce(resource, '')) <= 256),
  constraint admin_access_events_email_format check (actor_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

create index if not exists idx_admin_access_events_created
  on public.admin_access_events (created_at desc);

create index if not exists idx_admin_access_events_actor_created
  on public.admin_access_events (actor_email, created_at desc);

alter table public.admin_access_events enable row level security;

-- Optional capability overrides for team admins (null = default team set)
alter table public.esi_team_admins
  add column if not exists capabilities text[];

comment on column public.esi_team_admins.capabilities is
  'When set, replaces default team admin capabilities. Null = full team defaults.';
