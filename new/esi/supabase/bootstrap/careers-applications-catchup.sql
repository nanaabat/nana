-- Catch-up for esi-main: careers applications + interview booking kinds.
-- Run in Supabase SQL Editor on esi-main / tryesi.com.

create table if not exists public.careers_applications (
  id uuid primary key default gen_random_uuid(),
  role_slug text not null,
  role_title text not null,
  name text not null,
  email text not null,
  linkedin text,
  github text,
  project_note text not null,
  visa text not null check (visa in ('yes', 'no')),
  referral text,
  gender text,
  veteran text,
  resume_filename text,
  interview_booking_id uuid references public.beta_intro_bookings(id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending', 'interview_booked', 'declined', 'hired')),
  thank_you_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint careers_applications_name_len check (char_length(name) between 1 and 200),
  constraint careers_applications_email_len check (char_length(email) between 3 and 200),
  constraint careers_applications_note_len check (char_length(project_note) between 1 and 8000)
);

create index if not exists idx_careers_applications_email
  on public.careers_applications (lower(email));

create index if not exists idx_careers_applications_created
  on public.careers_applications (created_at desc);

create index if not exists idx_careers_applications_status
  on public.careers_applications (status, created_at desc);

alter table public.careers_applications enable row level security;

alter table public.beta_intro_bookings
  drop constraint if exists beta_intro_bookings_kind_check;

alter table public.beta_intro_bookings
  add constraint beta_intro_bookings_kind_check
  check (booking_kind in ('intro', 'office', 'careers_interview', 'head_lead_screen'));
