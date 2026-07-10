-- Head Beta Lead registry + payout ledger (funded from $20 beta MRR).

create table if not exists public.head_beta_leads (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  email text not null,
  user_id uuid references auth.users(id) on delete set null,
  -- Invite codes with this cohort_id attribute recruits to this lead (e.g. HBL-01).
  cohort_id text not null unique,
  payout_policy text not null default 'as_you_go',
  pay_cents_per_recruit integer not null default 250,
  pod_size integer not null default 100,
  status text not null default 'active',
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint head_beta_leads_name_len check (char_length(display_name) between 1 and 120),
  constraint head_beta_leads_email_len check (char_length(email) between 3 and 200),
  constraint head_beta_leads_cohort_len check (char_length(cohort_id) between 2 and 64),
  constraint head_beta_leads_policy_check check (
    payout_policy in ('as_you_go', 'pod_complete')
  ),
  constraint head_beta_leads_status_check check (
    status in ('invited', 'active', 'paused', 'ended')
  ),
  constraint head_beta_leads_pay_positive check (pay_cents_per_recruit > 0),
  constraint head_beta_leads_pod_positive check (pod_size > 0),
  constraint head_beta_leads_notes_len check (notes is null or char_length(notes) <= 2000)
);

create index if not exists idx_head_beta_leads_status
  on public.head_beta_leads (status, cohort_id);

create index if not exists idx_head_beta_leads_email
  on public.head_beta_leads (lower(email));

alter table public.head_beta_leads enable row level security;

-- Monthly accrual / payout batches per lead.
create table if not exists public.head_lead_payouts (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.head_beta_leads(id) on delete cascade,
  -- Calendar month this accrual covers (first day of month).
  period_month date not null,
  active_recruits integer not null default 0 check (active_recruits >= 0),
  pay_cents_per_recruit integer not null check (pay_cents_per_recruit > 0),
  amount_cents integer not null check (amount_cents >= 0),
  -- accrued = snapshot taken; held = waiting for pod_complete;
  -- releasable = ready to pay; paid = money sent; void = clawed back / canceled.
  status text not null default 'accrued',
  payout_policy text not null,
  paid_at timestamptz,
  payment_method text,
  payment_reference text,
  -- Links to esi_company_expenses when marked paid (OPEX / payroll).
  expense_id uuid references public.esi_company_expenses(id) on delete set null,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint head_lead_payouts_status_check check (
    status in ('accrued', 'held', 'releasable', 'paid', 'void')
  ),
  constraint head_lead_payouts_policy_check check (
    payout_policy in ('as_you_go', 'pod_complete')
  ),
  constraint head_lead_payouts_period_month check (
    period_month = date_trunc('month', period_month::timestamptz)::date
  ),
  constraint head_lead_payouts_payment_method_len check (
    payment_method is null or char_length(payment_method) <= 80
  ),
  constraint head_lead_payouts_payment_reference_len check (
    payment_reference is null or char_length(payment_reference) <= 120
  ),
  constraint head_lead_payouts_notes_len check (
    notes is null or char_length(notes) <= 2000
  ),
  constraint head_lead_payouts_unique_period unique (lead_id, period_month)
);

create index if not exists idx_head_lead_payouts_status
  on public.head_lead_payouts (status, period_month desc);

create index if not exists idx_head_lead_payouts_lead
  on public.head_lead_payouts (lead_id, period_month desc);

alter table public.head_lead_payouts enable row level security;
