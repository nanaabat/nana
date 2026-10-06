-- Metered overage, company login attempts, and directory groups.

alter table public.customer_enterprises
  add column if not exists sso_client_secret text;

alter table public.customer_team_members
  add column if not exists manager_ref text;

alter table public.customer_team_members
  add column if not exists license text;

create table if not exists public.customer_usage_charges (
  id uuid primary key default gen_random_uuid(),
  enterprise_id uuid,
  team_id uuid,
  subscription_id text,
  kind text not null check (kind in ('storage', 'geometry')),
  units bigint not null,
  cents integer not null check (cents > 0),
  description text not null,
  stripe_invoice_item_id text,
  created_at timestamptz not null default now()
);

create index if not exists idx_customer_usage_charges_subscription
  on public.customer_usage_charges (subscription_id, created_at);

create table if not exists public.customer_sso_attempts (
  state text primary key,
  user_id uuid not null,
  enterprise_id uuid not null,
  code_verifier text not null,
  nonce text not null,
  redirect_uri text not null,
  expires_at timestamptz not null
);

create table if not exists public.customer_sso_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  enterprise_id uuid not null,
  email text not null,
  issuer text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_customer_sso_sessions_user
  on public.customer_sso_sessions (user_id, expires_at);

create table if not exists public.customer_directory_groups (
  id uuid primary key default gen_random_uuid(),
  enterprise_id uuid not null references public.customer_enterprises (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  external_id text,
  created_at timestamptz not null default now(),
  unique (enterprise_id, display_name)
);

create unique index if not exists idx_customer_directory_groups_external
  on public.customer_directory_groups (enterprise_id, external_id)
  where external_id is not null;

create table if not exists public.customer_directory_group_members (
  group_id uuid not null references public.customer_directory_groups (id) on delete cascade,
  member_id uuid not null references public.customer_team_members (id) on delete cascade,
  primary key (group_id, member_id)
);

alter table public.customer_usage_charges enable row level security;
alter table public.customer_sso_attempts enable row level security;
alter table public.customer_sso_sessions enable row level security;
alter table public.customer_directory_groups enable row level security;
alter table public.customer_directory_group_members enable row level security;
