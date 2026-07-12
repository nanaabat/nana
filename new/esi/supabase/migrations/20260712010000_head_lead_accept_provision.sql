-- Link Head Lead applications ↔ roster, track accept/provision, seed metadata.

alter table public.head_lead_applications
  add column if not exists head_beta_lead_id uuid references public.head_beta_leads (id) on delete set null;

alter table public.head_lead_applications
  add column if not exists processed_at timestamptz;

alter table public.head_lead_applications
  add column if not exists processed_by uuid references auth.users (id) on delete set null;

alter table public.head_lead_applications
  add column if not exists invite_codes_seeded integer not null default 0;

alter table public.head_lead_applications
  add column if not exists agreement_email_sent_at timestamptz;

alter table public.head_lead_applications
  add column if not exists decline_email_sent_at timestamptz;

alter table public.head_beta_leads
  add column if not exists application_id uuid references public.head_lead_applications (id) on delete set null;

create unique index if not exists idx_head_beta_leads_application_id
  on public.head_beta_leads (application_id)
  where application_id is not null;

create index if not exists idx_head_lead_applications_lead
  on public.head_lead_applications (head_beta_lead_id)
  where head_beta_lead_id is not null;
