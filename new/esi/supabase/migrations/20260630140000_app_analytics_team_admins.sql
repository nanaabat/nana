-- App surface page views (pricing, dashboard, studio, etc.) + DB-managed admin roster.

create table if not exists public.app_page_views (
  id uuid primary key default gen_random_uuid(),
  visitor_id text,
  session_id text not null,
  user_id uuid references auth.users(id) on delete set null,
  path text not null,
  surface text not null,
  feature text,
  referrer_host text,
  theme text,
  viewport_w smallint,
  created_at timestamptz not null default now(),
  constraint app_page_views_session_len check (char_length(session_id) <= 64),
  constraint app_page_views_path_len check (char_length(path) <= 512),
  constraint app_page_views_surface_len check (char_length(surface) <= 64)
);

create index if not exists idx_app_page_views_created
  on public.app_page_views (created_at desc);

create index if not exists idx_app_page_views_surface_created
  on public.app_page_views (surface, created_at desc);

create index if not exists idx_app_page_views_path_created
  on public.app_page_views (path, created_at desc);

alter table public.app_page_views enable row level security;

-- Additional admin emails (OG list stays in ESI_ADMIN_EMAILS env).
create table if not exists public.esi_team_admins (
  email text primary key,
  added_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint esi_team_admins_email_format check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

create index if not exists idx_esi_team_admins_created
  on public.esi_team_admins (created_at desc);

alter table public.esi_team_admins enable row level security;
