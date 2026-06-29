-- Beta Lounge: community threads, replies, and office-hour bookings for active beta members.

create table if not exists public.beta_lounge_threads (
  id uuid primary key default gen_random_uuid(),
  author_user_id uuid not null references auth.users(id) on delete cascade,
  author_email text not null,
  kind text not null default 'general',
  title text not null,
  body text not null,
  status text not null default 'open',
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null,
  reply_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint beta_lounge_threads_kind_check check (kind in ('bug', 'access', 'howto', 'general')),
  constraint beta_lounge_threads_status_check check (status in ('open', 'resolved')),
  constraint beta_lounge_threads_title_len check (char_length(title) <= 200),
  constraint beta_lounge_threads_body_len check (char_length(body) <= 8000)
);

create index if not exists idx_beta_lounge_threads_created
  on public.beta_lounge_threads (created_at desc);

create index if not exists idx_beta_lounge_threads_status_created
  on public.beta_lounge_threads (status, created_at desc);

create index if not exists idx_beta_lounge_threads_kind_created
  on public.beta_lounge_threads (kind, created_at desc);

create table if not exists public.beta_lounge_replies (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.beta_lounge_threads(id) on delete cascade,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  author_email text not null,
  body text not null,
  is_staff boolean not null default false,
  created_at timestamptz not null default now(),
  constraint beta_lounge_replies_body_len check (char_length(body) <= 4000)
);

create index if not exists idx_beta_lounge_replies_thread_created
  on public.beta_lounge_replies (thread_id, created_at asc);

alter table public.beta_lounge_threads enable row level security;
alter table public.beta_lounge_replies enable row level security;

-- Office hours reuse intro booking slots; distinguish applicant intro vs member help.
alter table public.beta_intro_bookings
  add column if not exists booking_kind text not null default 'intro';

alter table public.beta_intro_bookings
  add column if not exists member_user_id uuid references auth.users(id) on delete set null;

alter table public.beta_intro_bookings
  drop constraint if exists beta_intro_bookings_status_check;

alter table public.beta_intro_bookings
  add constraint beta_intro_bookings_status_check check (status in ('confirmed', 'cancelled'));

alter table public.beta_intro_bookings
  drop constraint if exists beta_intro_bookings_kind_check;

alter table public.beta_intro_bookings
  add constraint beta_intro_bookings_kind_check check (booking_kind in ('intro', 'office'));
