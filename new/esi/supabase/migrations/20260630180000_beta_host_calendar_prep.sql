-- Host calendar prep + ICS subscription tokens for team leads.

create table if not exists public.beta_host_calendar_tokens (
  host_email text primary key,
  token text not null unique,
  created_at timestamptz not null default now(),
  constraint beta_host_calendar_tokens_email_format check (host_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

create table if not exists public.beta_booking_prep (
  booking_id uuid primary key references public.beta_intro_bookings(id) on delete cascade,
  host_email text not null,
  checklist jsonb not null default '[]'::jsonb,
  host_notes text not null default '',
  member_context jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists idx_beta_booking_prep_host
  on public.beta_booking_prep (host_email);

alter table public.beta_host_calendar_tokens enable row level security;
alter table public.beta_booking_prep enable row level security;

-- Allow announcements channel for staff broadcasts.
alter table public.beta_lounge_threads drop constraint if exists beta_lounge_threads_kind_check;
alter table public.beta_lounge_threads
  add constraint beta_lounge_threads_kind_check
  check (kind in ('bug', 'access', 'howto', 'general', 'announcements'));
