-- Beta program bootstrap — paste entire file into Supabase SQL Editor → Run
-- Safe to re-run (uses IF NOT EXISTS / IF NOT EXISTS columns).
-- Use this if you see: relation "public.beta_code_requests" does not exist

-- ---------------------------------------------------------------------------
-- 1. Invite codes (needed for admin accept flow)
-- ---------------------------------------------------------------------------
create table if not exists public.invite_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  cohort_id text,
  note text,
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint invite_codes_code_unique unique (code)
);

alter table public.invite_codes
  add column if not exists complimentary boolean not null default false;

alter table public.invite_codes
  add column if not exists reusable boolean not null default false;

create index if not exists idx_invite_codes_code on public.invite_codes (lower(code));
create index if not exists idx_invite_codes_cohort on public.invite_codes (cohort_id);
create index if not exists idx_invite_codes_unassigned
  on public.invite_codes (cohort_id, created_at)
  where redeemed_by is null and revoked_at is null;

alter table public.invite_codes enable row level security;

-- ---------------------------------------------------------------------------
-- 2. Beta applications
-- ---------------------------------------------------------------------------
create table if not exists public.beta_code_requests (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint beta_code_requests_email_unique unique (email)
);

alter table public.beta_code_requests
  add column if not exists status text not null default 'pending';

alter table public.beta_code_requests
  drop constraint if exists beta_code_requests_status_check;

alter table public.beta_code_requests
  add constraint beta_code_requests_status_check
  check (status in ('pending', 'accepted', 'rejected'));

alter table public.beta_code_requests
  add column if not exists invite_code_id uuid references public.invite_codes(id) on delete set null;

alter table public.beta_code_requests
  add column if not exists processed_at timestamptz;

alter table public.beta_code_requests
  add column if not exists processed_by uuid references auth.users(id) on delete set null;

alter table public.beta_code_requests
  add column if not exists email_sent_at timestamptz;

alter table public.beta_code_requests
  add column if not exists admin_notes text;

alter table public.beta_code_requests
  add column if not exists intro_call_booked_at timestamptz;

alter table public.beta_code_requests
  add column if not exists calendly_event_uri text;

alter table public.beta_code_requests
  add column if not exists intro_host_email text;

create index if not exists idx_beta_code_requests_created
  on public.beta_code_requests (created_at desc);

create index if not exists idx_beta_code_requests_status
  on public.beta_code_requests (status, created_at desc);

alter table public.beta_code_requests enable row level security;

-- ---------------------------------------------------------------------------
-- 3. In-house intro call bookings
-- ---------------------------------------------------------------------------
create table if not exists public.beta_intro_bookings (
  id uuid primary key default gen_random_uuid(),
  host_email text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  applicant_email text not null,
  status text not null default 'confirmed',
  hold_expires_at timestamptz,
  created_at timestamptz not null default now(),
  constraint beta_intro_bookings_status_check check (status in ('hold', 'confirmed', 'cancelled'))
);

create unique index if not exists idx_beta_intro_bookings_active_host_starts
  on public.beta_intro_bookings (host_email, starts_at)
  where status in ('hold', 'confirmed');

create index if not exists idx_beta_intro_bookings_starts
  on public.beta_intro_bookings (starts_at);

create index if not exists idx_beta_intro_bookings_applicant
  on public.beta_intro_bookings (applicant_email);

create index if not exists idx_beta_intro_bookings_hold_expires
  on public.beta_intro_bookings (hold_expires_at)
  where status = 'hold';

alter table public.beta_intro_bookings enable row level security;

-- FK added after both tables exist
alter table public.beta_code_requests
  add column if not exists intro_booking_id uuid references public.beta_intro_bookings (id) on delete set null;

alter table public.beta_code_requests
  add column if not exists cad_softwares text[] not null default '{}';

alter table public.beta_code_requests
  add column if not exists versioning_tools text[] not null default '{}';

alter table public.beta_code_requests
  add column if not exists tools_other text;

alter table public.beta_code_requests
  add column if not exists rejection_reason text;

alter table public.beta_code_requests
  add column if not exists future_category text;

alter table public.beta_code_requests
  add column if not exists rejection_email_sent_at timestamptz;

create index if not exists beta_code_requests_future_category_idx
  on public.beta_code_requests (future_category)
  where future_category is not null;

-- Done — verify:
-- select count(*) from public.beta_code_requests;
-- select count(*) from public.beta_intro_bookings;
