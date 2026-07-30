-- Agreement → sign → provision; hours-based pay.

-- Application statuses: awaiting signature before accept.
alter table public.head_lead_applications
  drop constraint if exists head_lead_applications_status_check;

alter table public.head_lead_applications
  add constraint head_lead_applications_status_check
  check (status in (
    'pending',
    'reviewing',
    'agreement_sent',
    'signed',
    'accepted',
    'declined'
  ));

alter table public.head_lead_applications
  add column if not exists agreement_sign_token uuid;

alter table public.head_lead_applications
  add column if not exists agreement_signed_at timestamptz;

alter table public.head_lead_applications
  add column if not exists personal_invite_code_id uuid references public.invite_codes (id) on delete set null;

create unique index if not exists idx_head_lead_applications_sign_token
  on public.head_lead_applications (agreement_sign_token)
  where agreement_sign_token is not null;

-- Hourly coaching logs (pay = hours × rate).
create table if not exists public.head_lead_hour_logs (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.head_beta_leads (id) on delete cascade,
  work_date date not null default (timezone('utc', now()))::date,
  hours numeric(6, 2) not null check (hours > 0 and hours <= 24),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint head_lead_hour_logs_note_len check (note is null or char_length(note) <= 500)
);

create index if not exists idx_head_lead_hour_logs_lead_date
  on public.head_lead_hour_logs (lead_id, work_date desc);

alter table public.head_lead_hour_logs enable row level security;

-- Optional explicit hourly rate on lead (defaults to $2.50 / hr in app).
alter table public.head_beta_leads
  add column if not exists pay_cents_per_hour integer;

comment on column public.head_beta_leads.pay_cents_per_hour is
  'Coaching pay cents per hour logged. Null → app default ($2.50).';
