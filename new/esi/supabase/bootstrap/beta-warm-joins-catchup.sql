-- Warm join commitments from /join-beta (known contacts).

create table if not exists public.beta_warm_joins (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  role text not null check (role in ('beta', 'head_lead')),
  intro_booking_id uuid references public.beta_intro_bookings(id) on delete set null,
  kickoff_starts_at timestamptz,
  kickoff_ends_at timestamptz,
  test_windows jsonb not null default '[]'::jsonb,
  commitment_accepted_at timestamptz not null default now(),
  commitment_email_sent_at timestamptz,
  admin_notified_at timestamptz,
  created_at timestamptz not null default now(),
  constraint beta_warm_joins_name_len check (char_length(name) between 1 and 200),
  constraint beta_warm_joins_email_len check (char_length(email) between 3 and 200)
);

create index if not exists idx_beta_warm_joins_email
  on public.beta_warm_joins (lower(email));

create index if not exists idx_beta_warm_joins_created
  on public.beta_warm_joins (created_at desc);

alter table public.beta_warm_joins enable row level security;

-- Phone for Zoom reminders on warm joins.

alter table public.beta_warm_joins
  add column if not exists phone text,
  add column if not exists zoom_invite_sent_at timestamptz;

alter table public.beta_warm_joins
  drop constraint if exists beta_warm_joins_phone_len;

alter table public.beta_warm_joins
  add constraint beta_warm_joins_phone_len
  check (phone is null or char_length(phone) between 7 and 32);

-- SMS reminder tracking on warm joins.

alter table public.beta_warm_joins
  add column if not exists sms_reminder_sent_at timestamptz;

-- Tools intake on warm joins (/join-beta).
alter table public.beta_warm_joins
  add column if not exists cad_softwares text[] not null default '{}',
  add column if not exists versioning_tools text[] not null default '{}',
  add column if not exists tools_other text;

comment on column public.beta_warm_joins.cad_softwares is
  'CAD / design apps selected on /join-beta.';
comment on column public.beta_warm_joins.versioning_tools is
  'Versioning / PDM / file sync tools selected on /join-beta.';
comment on column public.beta_warm_joins.tools_other is
  'Free-text other tools.';

