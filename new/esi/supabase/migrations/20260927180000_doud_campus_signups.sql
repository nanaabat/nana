-- Public Doud Campus student beta. .edu join, no invite key.
-- Caps live in application code. This table stores who signed up.

create table if not exists public.doud_campus_signups (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  name text not null,
  phone text not null,
  level text not null check (level in ('undergraduate', 'graduate')),
  school_id text not null,
  major text not null,
  day_pair text not null check (day_pair in ('mon_wed', 'tue_thu')),
  time_of_day text not null check (time_of_day in ('morning', 'afternoon', 'evening')),
  cad_softwares jsonb not null default '[]'::jsonb,
  ai_tools jsonb not null default '[]'::jsonb,
  versioning_tools jsonb not null default '[]'::jsonb,
  tools_other text not null default '',
  instagram text not null default '',
  x_handle text not null default '',
  tiktok text not null default '',
  terms_accepted_at timestamptz not null default now(),
  user_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint doud_campus_signups_email_unique unique (email),
  constraint doud_campus_signups_name_len check (char_length(name) between 1 and 200),
  constraint doud_campus_signups_email_len check (char_length(email) between 6 and 200)
);

create index if not exists idx_doud_campus_signups_school
  on public.doud_campus_signups (school_id);

create index if not exists idx_doud_campus_signups_created
  on public.doud_campus_signups (created_at desc);

alter table public.doud_campus_signups enable row level security;

insert into public.feature_flags (key, description, enabled, default_ring, travel_stage)
values
  (
    'doud_campus_beta',
    'Public Doud Campus student beta. .edu join, Google sign-up, Student Beta access at $11.11. No invite key.',
    true,
    'public',
    'started'
  )
on conflict (key) do update
set
  description = excluded.description,
  enabled = true,
  default_ring = 'public',
  updated_at = now();
