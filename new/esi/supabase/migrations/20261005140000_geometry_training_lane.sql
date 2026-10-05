-- Shape copies for training. A job is inserted only after consent.
-- Mesh bytes stay in the geometry-training bucket, not in these tables.

alter table public.ooo_training_consent
  add column if not exists shape_copy boolean not null default false;

alter table public.ooo_training_consent
  add column if not exists terms_version text;

alter table public.customer_enterprises
  add column if not exists training_allowed boolean not null default false;

alter table public.customer_teams
  add column if not exists training_allowed boolean not null default false;

create table if not exists public.geometry_training_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  team_id uuid,
  enterprise_id uuid,
  source_key text,
  content_hash text not null,
  command text,
  host text,
  dimension text check (dimension is null or dimension in ('2d', '3d')),
  project_id text,
  vault_id text,
  status text not null default 'pending' check (status in ('pending', 'done', 'failed')),
  created_at timestamptz not null default now()
);

create unique index if not exists idx_geometry_training_jobs_source
  on public.geometry_training_jobs (user_id, content_hash, coalesce(source_key, ''));

create table if not exists public.geometry_training_samples (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  team_id uuid,
  enterprise_id uuid,
  source_key text,
  content_hash text not null,
  command text,
  dimension text check (dimension is null or dimension in ('2d', '3d')),
  storage_prefix text not null,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_geometry_training_samples_source
  on public.geometry_training_samples (user_id, content_hash, coalesce(source_key, ''));

alter table public.geometry_training_jobs enable row level security;
alter table public.geometry_training_samples enable row level security;
