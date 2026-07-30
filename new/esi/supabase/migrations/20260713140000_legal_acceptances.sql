-- Per-person legal acceptance records + richer agreement signatures.

create table if not exists public.legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  email text,
  doc_slug text not null,
  doc_version text not null,
  source text not null
    check (source in (
      'signup',
      'checkout',
      'beta_sign',
      'head_lead_sign',
      'head_lead_apply',
      'admin'
    )),
  accepted_at timestamptz not null default now(),
  ip text,
  user_agent text,
  metadata jsonb not null default '{}'::jsonb
);

create index if not exists idx_legal_acceptances_user_doc
  on public.legal_acceptances (user_id, doc_slug, accepted_at desc);

create index if not exists idx_legal_acceptances_email_doc
  on public.legal_acceptances (lower(email), doc_slug, accepted_at desc)
  where email is not null;

create index if not exists idx_legal_acceptances_doc_accepted
  on public.legal_acceptances (doc_slug, accepted_at desc);

alter table public.legal_acceptances enable row level security;

-- Service role writes; authenticated users may read their own rows.
create policy "Users read own legal acceptances"
  on public.legal_acceptances for select
  using (auth.uid() = user_id);

alter table public.beta_code_requests
  add column if not exists agreement_version text;

alter table public.beta_code_requests
  add column if not exists agreement_signed_ip text;

alter table public.beta_code_requests
  add column if not exists agreement_signed_user_agent text;

alter table public.head_lead_applications
  add column if not exists agreement_version text;

alter table public.head_lead_applications
  add column if not exists agreement_signed_ip text;

alter table public.head_lead_applications
  add column if not exists agreement_signed_user_agent text;
