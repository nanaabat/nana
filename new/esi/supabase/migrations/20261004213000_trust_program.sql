-- Internal trust program: evidence, exceptions, policy acknowledgements, vendor reviews.
-- The control catalog lives in code. These tables store what an auditor would ask to see later.

create table if not exists public.esi_trust_evidence (
  id uuid primary key default gen_random_uuid(),
  test_key text not null,
  status text not null check (status in ('pass', 'fail', 'unavailable')),
  summary text not null,
  detail jsonb not null default '{}'::jsonb,
  actor_email text not null,
  created_at timestamptz not null default now(),
  constraint esi_trust_evidence_summary_len check (char_length(summary) between 1 and 500),
  constraint esi_trust_evidence_actor_len check (char_length(actor_email) between 3 and 200)
);

create index if not exists idx_esi_trust_evidence_test
  on public.esi_trust_evidence (test_key, created_at desc);

create table if not exists public.esi_trust_exceptions (
  id uuid primary key default gen_random_uuid(),
  control_key text not null,
  reason text not null,
  accepted_by text not null,
  expires_on date not null,
  created_at timestamptz not null default now(),
  constraint esi_trust_exceptions_reason_len check (char_length(reason) between 8 and 500),
  constraint esi_trust_exceptions_actor_len check (char_length(accepted_by) between 3 and 200)
);

create index if not exists idx_esi_trust_exceptions_control
  on public.esi_trust_exceptions (control_key, expires_on);

create table if not exists public.esi_trust_policy_acks (
  id uuid primary key default gen_random_uuid(),
  policy_key text not null,
  policy_version text not null,
  email text not null,
  created_at timestamptz not null default now(),
  unique (policy_key, policy_version, email),
  constraint esi_trust_policy_acks_email_len check (char_length(email) between 3 and 200)
);

create table if not exists public.esi_trust_vendor_reviews (
  vendor_key text primary key,
  reviewed_on date,
  dpa_on_file boolean not null default false,
  notes text not null default '',
  updated_by text not null,
  updated_at timestamptz not null default now(),
  constraint esi_trust_vendor_notes_len check (char_length(notes) <= 500),
  constraint esi_trust_vendor_actor_len check (char_length(updated_by) between 3 and 200)
);

alter table public.esi_trust_evidence enable row level security;
alter table public.esi_trust_exceptions enable row level security;
alter table public.esi_trust_policy_acks enable row level security;
alter table public.esi_trust_vendor_reviews enable row level security;

revoke all on table public.esi_trust_evidence from anon, authenticated;
revoke all on table public.esi_trust_exceptions from anon, authenticated;
revoke all on table public.esi_trust_policy_acks from anon, authenticated;
revoke all on table public.esi_trust_vendor_reviews from anon, authenticated;
