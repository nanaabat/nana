-- Careers mini-ATS: resume storage, pipeline stages, multi-round interviews,
-- scorecard stub, and OAuth credential seam for future Google/Zoom.

insert into storage.buckets (id, name, public)
select 'careers-resumes', 'careers-resumes', false
where not exists (select 1 from storage.buckets where id = 'careers-resumes');

-- Widen application status for pipeline (keep legacy values).
alter table public.careers_applications
  drop constraint if exists careers_applications_status_check;

alter table public.careers_applications
  add column if not exists resume_storage_path text,
  add column if not exists resume_content_type text,
  add column if not exists resume_bytes integer,
  add column if not exists pipeline_stage text not null default 'applied',
  add column if not exists current_round integer not null default 0,
  add column if not exists rejection_reason text,
  add column if not exists decision_notes text,
  add column if not exists hired_at timestamptz,
  add column if not exists hired_by uuid references auth.users(id) on delete set null,
  add column if not exists beta_request_id uuid references public.beta_code_requests(id) on delete set null,
  add column if not exists invite_code_id uuid references public.invite_codes(id) on delete set null,
  add column if not exists beta_invite_sent_at timestamptz;

update public.careers_applications
set pipeline_stage = case status
  when 'interview_booked' then 'interview'
  when 'declined' then 'rejected'
  when 'hired' then 'hired'
  else coalesce(nullif(pipeline_stage, ''), 'applied')
end
where true;

alter table public.careers_applications
  add constraint careers_applications_status_check
  check (status in (
    'pending',
    'slots_sent',
    'interview_booked',
    'interview_completed',
    'offer',
    'declined',
    'hired'
  ));

alter table public.careers_applications
  drop constraint if exists careers_applications_pipeline_stage_check;

alter table public.careers_applications
  add constraint careers_applications_pipeline_stage_check
  check (pipeline_stage in (
    'applied',
    'interview',
    'offer',
    'hired',
    'rejected'
  ));

create index if not exists idx_careers_applications_role_status
  on public.careers_applications (role_slug, status, created_at desc);

create index if not exists idx_careers_applications_pipeline
  on public.careers_applications (pipeline_stage, created_at desc);

-- One row per interview round (1st, 2nd, …).
create table if not exists public.careers_interview_rounds (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.careers_applications(id) on delete cascade,
  round_number integer not null check (round_number >= 1),
  kind text not null default 'interview'
    check (kind in ('first', 'technical', 'culture', 'final', 'interview')),
  duration_minutes integer not null default 120 check (duration_minutes between 30 and 480),
  booking_id uuid references public.beta_intro_bookings(id) on delete set null,
  status text not null default 'slots_sent'
    check (status in ('slots_sent', 'booked', 'completed', 'no_show', 'cancelled')),
  decision text
    check (decision is null or decision in ('next_interview', 'reject', 'advance', 'hire')),
  decision_notes text,
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  slots_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (application_id, round_number)
);

create index if not exists idx_careers_interview_rounds_app
  on public.careers_interview_rounds (application_id, round_number);

alter table public.careers_interview_rounds enable row level security;

-- Scorecards stub (UI later).
create table if not exists public.careers_interview_scorecards (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.careers_interview_rounds(id) on delete cascade,
  reviewer_user_id uuid references auth.users(id) on delete set null,
  criteria jsonb not null default '{}'::jsonb,
  overall_score numeric(4, 2),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_careers_scorecards_round
  on public.careers_interview_scorecards (round_id);

alter table public.careers_interview_scorecards enable row level security;

-- Future Google Calendar / Zoom OAuth refresh tokens (unused in v1).
create table if not exists public.integration_credentials (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('google_calendar', 'zoom')),
  host_email text not null,
  refresh_token_encrypted text,
  access_token_encrypted text,
  token_expires_at timestamptz,
  scopes text[] not null default '{}',
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, host_email)
);

alter table public.integration_credentials enable row level security;
