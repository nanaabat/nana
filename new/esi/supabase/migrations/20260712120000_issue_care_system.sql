-- Issue Care: structured beta reports, test-window prompts, 1-month program window, discontinue.

-- Ensure name exists (may lag if 20260711130000 was never applied on this DB).
alter table public.beta_code_requests
  add column if not exists name text;

-- ---------------------------------------------------------------------------
-- beta_code_requests: program window + discontinue
-- ---------------------------------------------------------------------------
alter table public.beta_code_requests
  add column if not exists program_starts_at timestamptz,
  add column if not exists program_ends_at timestamptz,
  add column if not exists discontinued_at timestamptz,
  add column if not exists discontinued_by uuid,
  add column if not exists discontinued_reason text,
  add column if not exists continued_at timestamptz;

comment on column public.beta_code_requests.program_starts_at is
  'When the 1-month beta test window began (usually accept time).';
comment on column public.beta_code_requests.program_ends_at is
  'End of current test month; prompts stop after this unless continued.';
comment on column public.beta_code_requests.discontinued_at is
  'When admin discontinued the tester; issue-care emails must not send.';

create index if not exists beta_code_requests_accepted_active_idx
  on public.beta_code_requests (status, program_ends_at)
  where status = 'accepted' and discontinued_at is null;

-- Backfill accepted rows that lack a program window (invite email time + 30 days).
update public.beta_code_requests
set
  program_starts_at = coalesce(program_starts_at, processed_at, email_sent_at, created_at),
  program_ends_at = coalesce(
    program_ends_at,
    coalesce(processed_at, email_sent_at, created_at) + interval '30 days'
  )
where status = 'accepted'
  and (program_starts_at is null or program_ends_at is null);

-- Accept RPC: set 1-month program window
create or replace function public.accept_beta_request_with_invite(
  p_request_id uuid,
  p_admin_id uuid,
  p_cohort text default 'beta-2026-06-27'
)
returns table (
  invite_id uuid,
  invite_code text,
  applicant_email text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.beta_code_requests%rowtype;
  v_invite public.invite_codes%rowtype;
begin
  perform public.release_expired_beta_invite_assignments(30);

  select * into v_req
  from public.beta_code_requests
  where id = p_request_id
    and status = 'pending'
  for update;

  if not found then
    return;
  end if;

  select ic.* into v_invite
  from public.invite_codes ic
  where ic.cohort_id = p_cohort
    and ic.complimentary = false
    and ic.reusable = false
    and ic.redeemed_by is null
    and ic.revoked_at is null
    and ic.code ~ '^ESI-[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}$'
    and not exists (
      select 1
      from public.beta_code_requests b
      where b.invite_code_id = ic.id
    )
  order by ic.created_at asc
  for update of ic skip locked
  limit 1;

  if not found then
    return;
  end if;

  update public.beta_code_requests
  set
    status = 'accepted',
    invite_code_id = v_invite.id,
    processed_at = now(),
    processed_by = p_admin_id,
    email_sent_at = now(),
    program_starts_at = now(),
    program_ends_at = now() + interval '30 days',
    discontinued_at = null,
    discontinued_by = null,
    discontinued_reason = null,
    continued_at = null
  where id = p_request_id
    and status = 'pending';

  if not found then
    return;
  end if;

  invite_id := v_invite.id;
  invite_code := v_invite.code;
  applicant_email := v_req.email;
  return next;
end;
$$;

revoke all on function public.accept_beta_request_with_invite(uuid, uuid, text) from public;
grant execute on function public.accept_beta_request_with_invite(uuid, uuid, text) to service_role;

-- ---------------------------------------------------------------------------
-- Canonical tester profile (editable test windows)
-- ---------------------------------------------------------------------------
create table if not exists public.beta_tester_profiles (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  name text,
  user_id uuid,
  beta_request_id uuid references public.beta_code_requests (id) on delete set null,
  warm_join_id uuid,
  cohort text not null default 'beta'
    check (cohort in ('beta', 'head_lead', 'team')),
  test_windows jsonb not null default '[]'::jsonb,
  prompts_paused_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint beta_tester_profiles_email_unique unique (email)
);

create index if not exists beta_tester_profiles_user_idx
  on public.beta_tester_profiles (user_id)
  where user_id is not null;

alter table public.beta_tester_profiles enable row level security;

-- ---------------------------------------------------------------------------
-- program_issues + related
-- ---------------------------------------------------------------------------
create table if not exists public.program_issues (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  reporter_user_id uuid,
  reporter_email text not null,
  reporter_name text,
  reporter_cohort text not null default 'beta'
    check (reporter_cohort in ('invited', 'applied', 'beta', 'head_lead', 'team')),
  beta_request_id uuid references public.beta_code_requests (id) on delete set null,
  source text not null default 'in_app'
    check (source in (
      'test_window_email',
      'meeting_form',
      'in_app',
      'lounge_promote',
      'crash',
      'admin',
      'weekly_checkin'
    )),
  product text not null default 'unknown'
    check (product in ('echo', 'inum', 'orwrd', 'mist', 'system', 'network', 'unknown')),
  category text not null default 'bug'
    check (category in (
      'bug', 'ux', 'access', 'performance', 'data_loss', 'crash', 'network', 'other'
    )),
  severity text not null default 'medium'
    check (severity in ('low', 'medium', 'high', 'critical')),
  environment text not null default 'beta'
    check (environment in ('beta', 'production', 'staging')),
  title text not null,
  summary text,
  expected text,
  actual text,
  steps_to_reproduce text,
  workaround text,
  app_version text,
  platform text,
  os text,
  route_or_screen text,
  session_id text,
  correlation_id text,
  status text not null default 'open'
    check (status in (
      'open', 'triaging', 'need_info', 'in_progress', 'fixed', 'wont_fix', 'duplicate'
    )),
  assignee_user_id uuid,
  fingerprint text,
  duplicate_of_id uuid references public.program_issues (id) on delete set null,
  occurrence_count int not null default 1,
  meeting_booking_id uuid,
  test_window jsonb,
  nothing_to_report boolean not null default false,
  fixed_at timestamptz,
  fix_summary text,
  fix_version text,
  pinned boolean not null default false
);

create index if not exists program_issues_status_sev_idx
  on public.program_issues (status, severity, created_at desc);
create index if not exists program_issues_reporter_email_idx
  on public.program_issues (reporter_email);
create index if not exists program_issues_beta_request_idx
  on public.program_issues (beta_request_id)
  where beta_request_id is not null;
create index if not exists program_issues_fingerprint_idx
  on public.program_issues (fingerprint)
  where fingerprint is not null;
create index if not exists program_issues_prod_pin_idx
  on public.program_issues (environment, pinned, severity, created_at desc);

alter table public.program_issues enable row level security;

create table if not exists public.program_issue_comments (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.program_issues (id) on delete cascade,
  author_user_id uuid,
  author_email text,
  body text not null,
  visible_to_reporter boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists program_issue_comments_issue_idx
  on public.program_issue_comments (issue_id, created_at);

alter table public.program_issue_comments enable row level security;

create table if not exists public.program_issue_events (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.program_issues (id) on delete cascade,
  kind text not null,
  actor_email text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists program_issue_events_issue_idx
  on public.program_issue_events (issue_id, created_at);

alter table public.program_issue_events enable row level security;

create table if not exists public.program_issue_emails (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid references public.program_issues (id) on delete set null,
  to_email text not null,
  kind text not null,
  resend_id text,
  created_at timestamptz not null default now()
);

alter table public.program_issue_emails enable row level security;

-- Idempotent prompt sends: one row per user/day/stage(/window)
create table if not exists public.program_prompt_sends (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  et_date date not null,
  stage text not null
    check (stage in ('morning', 'during', 'eod', 'weekly')),
  window_key text not null default '',
  beta_request_id uuid references public.beta_code_requests (id) on delete set null,
  resend_id text,
  status text not null default 'sent'
    check (status in ('claimed', 'sent', 'failed', 'skipped')),
  created_at timestamptz not null default now(),
  constraint program_prompt_sends_unique unique (email, et_date, stage, window_key)
);

create index if not exists program_prompt_sends_date_idx
  on public.program_prompt_sends (et_date, stage);

alter table public.program_prompt_sends enable row level security;

create table if not exists public.program_checkins (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  beta_request_id uuid references public.beta_code_requests (id) on delete set null,
  week_start date not null,
  response text not null
    check (response in (
      'all_good',
      'did_not_test',
      'had_problems',
      'change_hours',
      'pause',
      'need_call'
    )),
  note text,
  created_at timestamptz not null default now(),
  constraint program_checkins_unique unique (email, week_start)
);

alter table public.program_checkins enable row level security;

-- Seed tester profiles from accepted beta + warm join windows (best effort).
insert into public.beta_tester_profiles (email, name, beta_request_id, warm_join_id, test_windows, cohort)
select
  lower(b.email),
  coalesce(nullif(trim(b.name), ''), w.name),
  b.id,
  b.warm_join_id,
  coalesce(w.test_windows, '[]'::jsonb),
  'beta'
from public.beta_code_requests b
left join public.beta_warm_joins w on w.id = b.warm_join_id
where b.status = 'accepted'
  and b.discontinued_at is null
on conflict (email) do update
set
  name = coalesce(excluded.name, public.beta_tester_profiles.name),
  beta_request_id = coalesce(excluded.beta_request_id, public.beta_tester_profiles.beta_request_id),
  warm_join_id = coalesce(excluded.warm_join_id, public.beta_tester_profiles.warm_join_id),
  test_windows = case
    when jsonb_array_length(excluded.test_windows) > 0 then excluded.test_windows
    else public.beta_tester_profiles.test_windows
  end,
  updated_at = now();
