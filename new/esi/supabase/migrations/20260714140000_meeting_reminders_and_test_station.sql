-- Day-of meeting reminders + testing-station session marks (overlap OK).

alter table public.beta_intro_bookings
  add column if not exists day_of_reminder_sent_at timestamptz;

create table if not exists public.beta_test_session_marks (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  beta_request_id uuid references public.beta_code_requests(id) on delete set null,
  et_date date not null,
  hour integer not null check (hour between 9 and 20),
  pre_test_sent_at timestamptz,
  marked_done_at timestamptz,
  created_at timestamptz not null default now(),
  constraint beta_test_session_marks_email_len check (char_length(email) between 3 and 200),
  constraint beta_test_session_marks_unique unique (email, et_date, hour)
);

create index if not exists idx_beta_test_session_marks_date
  on public.beta_test_session_marks (et_date, hour);

create index if not exists idx_beta_test_session_marks_email
  on public.beta_test_session_marks (lower(email), et_date);

alter table public.beta_test_session_marks enable row level security;

-- Service role only (admin/cron); no anon/authenticated policies.
