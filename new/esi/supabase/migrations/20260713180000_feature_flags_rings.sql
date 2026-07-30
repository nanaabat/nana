-- Feature rings: identity rings + optional continent/country geo + release travel stages.

create table if not exists public.feature_flags (
  key text primary key,
  description text not null default '',
  enabled boolean not null default true,
  default_ring text not null default 'off'
    check (default_ring in ('off', 'staff', 'allowlist', 'beta', 'public')),
  continents text[] not null default '{}'::text[],
  countries text[] not null default '{}'::text[],
  travel_stage text not null default 'started'
    check (travel_stage in ('started', 'on_test', 'on_beta', 'rings_configured', 'on_prod')),
  started_at timestamptz not null default now(),
  test_at timestamptz,
  beta_at timestamptz,
  rings_at timestamptz,
  prod_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint feature_flags_key_len check (char_length(key) between 2 and 80),
  constraint feature_flags_description_len check (char_length(description) <= 500)
);

create table if not exists public.feature_flag_grants (
  id uuid primary key default gen_random_uuid(),
  flag_key text not null references public.feature_flags (key) on delete cascade,
  email text not null,
  note text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint feature_flag_grants_email_len check (char_length(email) between 3 and 200),
  constraint feature_flag_grants_note_len check (note is null or char_length(note) <= 500),
  constraint feature_flag_grants_unique unique (flag_key, email)
);

create index if not exists idx_feature_flag_grants_email
  on public.feature_flag_grants (lower(email));

create index if not exists idx_feature_flag_grants_flag
  on public.feature_flag_grants (flag_key);

alter table public.feature_flags enable row level security;
alter table public.feature_flag_grants enable row level security;

revoke all on table public.feature_flags from anon, authenticated;
revoke all on table public.feature_flag_grants from anon, authenticated;
grant all on table public.feature_flags to service_role;
grant all on table public.feature_flag_grants to service_role;

insert into public.feature_flags (key, description, enabled, default_ring, travel_stage)
values
  (
    'models.orwd',
    'ORWD / forward CAD next-move surfaces',
    true,
    'staff',
    'on_beta'
  ),
  (
    'models.mist_v2',
    'Mist v2 Core token / vault role surfaces',
    true,
    'staff',
    'on_beta'
  ),
  (
    'models.echo_hosts',
    'Multi-host Echo setup (Rhino / Revit / Illustrator lanes)',
    true,
    'staff',
    'on_beta'
  )
on conflict (key) do nothing;
