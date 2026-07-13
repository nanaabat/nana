-- Beta hub: issue attachments + beta_hub source for in-app tester feedback.

-- Allow source = beta_hub on program_issues
alter table public.program_issues drop constraint if exists program_issues_source_check;
alter table public.program_issues
  add constraint program_issues_source_check check (source in (
    'test_window_email',
    'meeting_form',
    'in_app',
    'lounge_promote',
    'crash',
    'admin',
    'weekly_checkin',
    'beta_hub'
  ));

-- Optional love/hate / qualitative note on submissions
alter table public.program_issues
  add column if not exists sentiment text
    check (sentiment is null or sentiment in ('love', 'hate', 'mixed', 'neutral')),
  add column if not exists feedback_note text;

comment on column public.program_issues.sentiment is
  'Optional qualitative signal from Beta hub (love / hate / mixed / neutral).';
comment on column public.program_issues.feedback_note is
  'Optional freeform love/hate or general feedback from Beta hub.';

-- Attachments (images, videos, other files)
create table if not exists public.program_issue_attachments (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.program_issues (id) on delete cascade,
  uploader_user_id uuid,
  uploader_email text,
  storage_path text not null,
  content_type text not null,
  byte_size integer not null default 0,
  original_filename text,
  created_at timestamptz not null default now(),
  constraint program_issue_attachments_path_unique unique (storage_path)
);

create index if not exists program_issue_attachments_issue_idx
  on public.program_issue_attachments (issue_id, created_at desc);

alter table public.program_issue_attachments enable row level security;

-- Service role only (no anon/authenticated policies): mirrors issue care PII tables.
revoke all on table public.program_issue_attachments from anon, authenticated;
grant all on table public.program_issue_attachments to service_role;

insert into storage.buckets (id, name, public)
select 'program-issue-files', 'program-issue-files', false
where not exists (select 1 from storage.buckets where id = 'program-issue-files');
