-- Temporary engineer access: invite → sign-in + agreement → limited access (no Admin OS).
-- Admin can terminate. GitHub/docs provisioning is tracked as checklist fields.

create table if not exists public.temporary_engineer_access (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  user_id uuid references auth.users(id) on delete set null,
  status text not null default 'invited'
    check (status in ('invited', 'active', 'terminated')),
  agreement_sign_token uuid,
  agreement_email_sent_at timestamptz,
  agreement_signed_at timestamptz,
  agreement_version text,
  agreement_signed_ip text,
  agreement_signed_user_agent text,
  access_start_at timestamptz,
  access_end_at timestamptz,
  systems_in_scope text not null default 'GitHub repositories and internal product documents as authorized by Esi.',
  scope_notes text,
  compensation_summary text not null default 'Unpaid / volunteer assistance',
  github_username text,
  github_provisioned_at timestamptz,
  docs_access_granted_at timestamptz,
  admin_note text,
  invited_by text,
  terminated_at timestamptz,
  terminated_by text,
  terminate_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_temp_engineer_sign_token
  on public.temporary_engineer_access (agreement_sign_token)
  where agreement_sign_token is not null;

create index if not exists idx_temp_engineer_email_lower
  on public.temporary_engineer_access (lower(email));

create index if not exists idx_temp_engineer_status_created
  on public.temporary_engineer_access (status, created_at desc);

-- One open invite/active row per email (terminated rows do not block re-invite).
create unique index if not exists idx_temp_engineer_open_email
  on public.temporary_engineer_access (lower(email))
  where status in ('invited', 'active');

alter table public.temporary_engineer_access enable row level security;

-- Service role for admin/sign APIs. Authenticated users may read their own row.
create policy "Users read own temporary engineer access"
  on public.temporary_engineer_access for select
  using (
    auth.uid() = user_id
    or lower(coalesce(auth.jwt() ->> 'email', '')) = lower(email)
  );

-- Expand legal_acceptances source check for engineer signatures.
alter table public.legal_acceptances drop constraint if exists legal_acceptances_source_check;
alter table public.legal_acceptances
  add constraint legal_acceptances_source_check
  check (source in (
    'signup',
    'checkout',
    'beta_sign',
    'head_lead_sign',
    'head_lead_apply',
    'admin',
    'temp_engineer_sign'
  ));
