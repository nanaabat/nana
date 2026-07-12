-- Issue Care care-loop: link-identity prompt stage, hours logs, funnel support.

alter table public.program_prompt_sends
  drop constraint if exists program_prompt_sends_stage_check;

alter table public.program_prompt_sends
  add constraint program_prompt_sends_stage_check
  check (stage in (
    'morning', 'during', 'eod', 'weekly',
    'manual', 'manual_weekly', 'manual_link_identity'
  ));

-- Self-reported hours tested (vs scheduled windows)
create table if not exists public.program_hours_logs (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  beta_request_id uuid references public.beta_code_requests(id) on delete set null,
  et_date date not null,
  minutes_tested integer not null default 0
    check (minutes_tested >= 0 and minutes_tested <= 24 * 60),
  windows_scheduled integer not null default 0
    check (windows_scheduled >= 0 and windows_scheduled <= 40),
  note text,
  created_at timestamptz not null default now(),
  constraint program_hours_logs_email_format check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  constraint program_hours_logs_note_len check (char_length(coalesce(note, '')) <= 2000),
  unique (email, et_date)
);

create index if not exists idx_program_hours_logs_email_date
  on public.program_hours_logs (email, et_date desc);

alter table public.program_hours_logs enable row level security;
