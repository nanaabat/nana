-- Beta hub: tester/lead todos, optional testing-day schedule, richer report enums.

-- ---------------------------------------------------------------------------
-- Expand program_issues product + category for structured Beta hub reports
-- ---------------------------------------------------------------------------
alter table public.program_issues drop constraint if exists program_issues_product_check;
alter table public.program_issues
  add constraint program_issues_product_check check (product in (
    'echo',
    'chronicle',
    'vault',
    'portfolio',
    'desktop',
    'orwrd',
    'mist',
    'inum',
    'billing',
    'system',
    'network',
    'unknown'
  ));

alter table public.program_issues drop constraint if exists program_issues_category_check;
alter table public.program_issues
  add constraint program_issues_category_check check (category in (
    'bug',
    'design',
    'ux',
    'performance',
    'feature',
    'praise',
    'access',
    'data_loss',
    'crash',
    'network',
    'other'
  ));

-- ---------------------------------------------------------------------------
-- Optional per-tester testing day (admin/lead can set; otherwise derived from windows)
-- ---------------------------------------------------------------------------
create table if not exists public.beta_tester_schedule (
  email text primary key,
  testing_day date,
  meeting_at timestamptz,
  notes text,
  updated_by text,
  updated_at timestamptz not null default now(),
  constraint beta_tester_schedule_email_len check (char_length(email) between 3 and 320),
  constraint beta_tester_schedule_notes_len check (notes is null or char_length(notes) <= 2000),
  constraint beta_tester_schedule_updated_by_len check (
    updated_by is null or char_length(updated_by) <= 200
  )
);

alter table public.beta_tester_schedule enable row level security;
revoke all on table public.beta_tester_schedule from anon, authenticated;
grant all on table public.beta_tester_schedule to service_role;

-- ---------------------------------------------------------------------------
-- Per-user hub checklist (tester + lead templates)
-- ---------------------------------------------------------------------------
create table if not exists public.beta_hub_todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  email text not null,
  role text not null default 'tester'
    check (role in ('tester', 'lead')),
  template_key text not null,
  title text not null,
  description text,
  status text not null default 'todo'
    check (status in ('todo', 'doing', 'done', 'skipped')),
  due_on date,
  urgent boolean not null default false,
  sort_order integer not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint beta_hub_todos_email_len check (char_length(email) between 3 and 320),
  constraint beta_hub_todos_title_len check (char_length(title) between 1 and 300),
  constraint beta_hub_todos_desc_len check (description is null or char_length(description) <= 2000),
  constraint beta_hub_todos_template_len check (char_length(template_key) between 1 and 80),
  constraint beta_hub_todos_email_template_unique unique (email, role, template_key)
);

create index if not exists beta_hub_todos_email_status_idx
  on public.beta_hub_todos (email, role, status, sort_order);

create index if not exists beta_hub_todos_due_idx
  on public.beta_hub_todos (due_on)
  where due_on is not null and status <> 'done' and status <> 'skipped';

alter table public.beta_hub_todos enable row level security;
revoke all on table public.beta_hub_todos from anon, authenticated;
grant all on table public.beta_hub_todos to service_role;
