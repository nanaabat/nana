-- Landing page analytics: anonymous visitor movement, admin-read only.
-- No PII in props; service role inserts from /api/analytics/landing.

create table if not exists public.landing_analytics_events (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null,
  session_id text not null,
  user_id uuid references auth.users(id) on delete set null,
  event text not null,
  section text,
  path text,
  props jsonb not null default '{}'::jsonb,
  referrer_host text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  theme text,
  viewport_w smallint,
  created_at timestamptz not null default now(),
  constraint landing_analytics_visitor_id_len check (char_length(visitor_id) <= 64),
  constraint landing_analytics_session_id_len check (char_length(session_id) <= 64),
  constraint landing_analytics_event_len check (char_length(event) <= 128),
  constraint landing_analytics_section_len check (section is null or char_length(section) <= 64),
  constraint landing_analytics_path_len check (path is null or char_length(path) <= 512)
);

create index if not exists idx_landing_analytics_created
  on public.landing_analytics_events (created_at desc);

create index if not exists idx_landing_analytics_event_created
  on public.landing_analytics_events (event, created_at desc);

create index if not exists idx_landing_analytics_section_created
  on public.landing_analytics_events (section, created_at desc)
  where section is not null;

create index if not exists idx_landing_analytics_visitor_created
  on public.landing_analytics_events (visitor_id, created_at desc);

create index if not exists idx_landing_analytics_session_created
  on public.landing_analytics_events (session_id, created_at desc);

alter table public.landing_analytics_events enable row level security;

-- No client policies: inserts and reads use service role from API routes only.
