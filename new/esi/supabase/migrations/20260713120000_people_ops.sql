-- People Ops: company directory for employees + contractors (Head Leads linked).
-- See docs/PEOPLE_AND_BETA_OPS.md

-- ---------------------------------------------------------------------------
-- esi_people — system of record for anyone who works FOR Esi
-- ---------------------------------------------------------------------------
create table if not exists public.esi_people (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  display_name text not null,
  preferred_name text,
  user_id uuid references auth.users (id) on delete set null,
  relationship text not null default 'employee'
    check (relationship in ('employee', 'contractor', 'intern', 'advisor')),
  status text not null default 'offer_accepted'
    check (status in (
      'offer_accepted',
      'onboarding',
      'active',
      'leave',
      'ended',
      'alumni'
    )),
  title text,
  department text,
  manager_person_id uuid references public.esi_people (id) on delete set null,
  start_date date,
  end_date date,
  careers_application_id uuid references public.careers_applications (id) on delete set null,
  head_lead_id uuid references public.head_beta_leads (id) on delete set null,
  notes text,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint esi_people_email_unique unique (email),
  constraint esi_people_email_len check (char_length(email) between 3 and 200),
  constraint esi_people_display_name_len check (char_length(display_name) between 1 and 120),
  constraint esi_people_preferred_name_len check (
    preferred_name is null or char_length(preferred_name) between 1 and 80
  ),
  constraint esi_people_title_len check (title is null or char_length(title) <= 120),
  constraint esi_people_department_len check (department is null or char_length(department) <= 80),
  constraint esi_people_notes_len check (notes is null or char_length(notes) <= 4000),
  constraint esi_people_no_self_manager check (
    manager_person_id is null or manager_person_id <> id
  )
);

create index if not exists esi_people_status_idx
  on public.esi_people (status, relationship);

create index if not exists esi_people_department_idx
  on public.esi_people (department)
  where department is not null;

create index if not exists esi_people_head_lead_idx
  on public.esi_people (head_lead_id)
  where head_lead_id is not null;

create index if not exists esi_people_careers_app_idx
  on public.esi_people (careers_application_id)
  where careers_application_id is not null;

create unique index if not exists esi_people_email_lower_uidx
  on public.esi_people (lower(email));

alter table public.esi_people enable row level security;

-- ---------------------------------------------------------------------------
-- Audit trail
-- ---------------------------------------------------------------------------
create table if not exists public.esi_people_events (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.esi_people (id) on delete cascade,
  event_type text not null
    check (event_type in (
      'created',
      'status_changed',
      'profile_updated',
      'linked_careers',
      'linked_head_lead',
      'onboarding_item',
      'note',
      'ended'
    )),
  from_status text,
  to_status text,
  summary text not null,
  actor_user_id uuid references auth.users (id) on delete set null,
  actor_email text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint esi_people_events_summary_len check (char_length(summary) between 1 and 500)
);

create index if not exists esi_people_events_person_idx
  on public.esi_people_events (person_id, created_at desc);

alter table public.esi_people_events enable row level security;

-- ---------------------------------------------------------------------------
-- Onboarding checklist
-- ---------------------------------------------------------------------------
create table if not exists public.esi_people_onboarding_items (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.esi_people (id) on delete cascade,
  kind text not null
    check (kind in (
      'welcome_email',
      'admin_access',
      'beta_tester',
      'tools_accounts',
      'legal_docs',
      'start_date_set',
      'custom'
    )),
  label text not null,
  status text not null default 'todo'
    check (status in ('todo', 'done', 'skipped')),
  sort_order int not null default 0,
  completed_at timestamptz,
  completed_by uuid references auth.users (id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint esi_people_onboarding_label_len check (char_length(label) between 1 and 160),
  constraint esi_people_onboarding_notes_len check (notes is null or char_length(notes) <= 1000)
);

create index if not exists esi_people_onboarding_person_idx
  on public.esi_people_onboarding_items (person_id, sort_order);

alter table public.esi_people_onboarding_items enable row level security;

-- Optional: careers applications can point at the people row created on hire
alter table public.careers_applications
  add column if not exists person_id uuid references public.esi_people (id) on delete set null;

create index if not exists careers_applications_person_idx
  on public.careers_applications (person_id)
  where person_id is not null;
