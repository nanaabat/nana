-- Meet Doud: public time picks. Service role writes. Admins are emailed on confirm.

create table if not exists public.doud_meet_bookings (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  time_zone text not null default 'America/New_York',
  status text not null default 'confirmed',
  created_at timestamptz not null default now(),
  constraint doud_meet_bookings_status_check check (status in ('confirmed', 'cancelled'))
);

create unique index if not exists doud_meet_bookings_starts_confirmed
  on public.doud_meet_bookings (starts_at)
  where status = 'confirmed';

create index if not exists doud_meet_bookings_created
  on public.doud_meet_bookings (created_at desc);

alter table public.doud_meet_bookings enable row level security;

comment on table public.doud_meet_bookings is
  'Meet Doud bookings. Inserts go through the app service role. Confirm emails ESI_ADMIN_EMAILS.';
