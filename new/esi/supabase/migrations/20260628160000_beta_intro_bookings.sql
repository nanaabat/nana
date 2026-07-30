-- In-house beta intro call bookings (replaces Calendly).

create table if not exists public.beta_intro_bookings (
  id uuid primary key default gen_random_uuid(),
  host_email text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  applicant_email text not null,
  status text not null default 'confirmed',
  created_at timestamptz not null default now(),
  constraint beta_intro_bookings_status_check check (status in ('confirmed', 'cancelled')),
  constraint beta_intro_bookings_host_starts_unique unique (host_email, starts_at)
);

create index if not exists idx_beta_intro_bookings_starts
  on public.beta_intro_bookings (starts_at);

create index if not exists idx_beta_intro_bookings_applicant
  on public.beta_intro_bookings (applicant_email);

alter table public.beta_intro_bookings enable row level security;

alter table public.beta_code_requests
  add column if not exists intro_booking_id uuid references public.beta_intro_bookings (id) on delete set null;

alter table public.beta_code_requests
  add column if not exists intro_host_email text;
