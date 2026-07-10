-- Fundraising SAFE / valuation fields + company revenue ledger (beta Stripe inflows).

alter table public.esi_fundraising_milestones
  add column if not exists valuation_cents integer check (valuation_cents is null or valuation_cents >= 0),
  add column if not exists equity_pct numeric(6, 3) check (equity_pct is null or (equity_pct >= 0 and equity_pct <= 100)),
  add column if not exists instrument text,
  add column if not exists safe_status text,
  add column if not exists safe_doc_url text;

alter table public.esi_fundraising_milestones
  drop constraint if exists esi_fundraising_milestones_instrument_check;

alter table public.esi_fundraising_milestones
  add constraint esi_fundraising_milestones_instrument_check check (
    instrument is null or instrument in (
      'yc_post_money_safe',
      'yc_pre_money_safe',
      'priced_equity',
      'convertible_note',
      'grant',
      'other'
    )
  );

alter table public.esi_fundraising_milestones
  drop constraint if exists esi_fundraising_milestones_safe_status_check;

alter table public.esi_fundraising_milestones
  add constraint esi_fundraising_milestones_safe_status_check check (
    safe_status is null or safe_status in (
      'not_started',
      'drafting',
      'applied',
      'interview',
      'offered',
      'signed',
      'funded',
      'passed'
    )
  );

alter table public.esi_fundraising_milestones
  drop constraint if exists esi_fundraising_milestones_safe_doc_url_len;

alter table public.esi_fundraising_milestones
  add constraint esi_fundraising_milestones_safe_doc_url_len check (
    safe_doc_url is null or char_length(safe_doc_url) <= 500
  );

create table if not exists public.esi_company_revenue (
  id uuid primary key default gen_random_uuid(),
  source text not null default 'stripe',
  category text not null default 'beta_subscription',
  description text not null default '',
  amount_cents integer not null check (amount_cents >= 0),
  net_cents integer check (net_cents is null or net_cents >= 0),
  currency text not null default 'USD',
  received_on date not null,
  stripe_invoice_id text,
  stripe_subscription_id text,
  stripe_customer_id text,
  user_id uuid references auth.users(id) on delete set null,
  invite_code_id uuid,
  cohort_id text,
  invoice_url text,
  notes text,
  created_at timestamptz not null default now(),
  constraint esi_company_revenue_source_check check (
    source in ('stripe', 'manual', 'other')
  ),
  constraint esi_company_revenue_category_check check (
    category in (
      'beta_subscription',
      'enterprise',
      'other'
    )
  ),
  constraint esi_company_revenue_currency_len check (char_length(currency) = 3),
  constraint esi_company_revenue_description_len check (char_length(description) <= 500),
  constraint esi_company_revenue_notes_len check (notes is null or char_length(notes) <= 2000),
  constraint esi_company_revenue_invoice_url_len check (
    invoice_url is null or char_length(invoice_url) <= 500
  ),
  constraint esi_company_revenue_cohort_len check (
    cohort_id is null or char_length(cohort_id) <= 80
  )
);

create unique index if not exists idx_esi_company_revenue_stripe_invoice
  on public.esi_company_revenue (stripe_invoice_id)
  where stripe_invoice_id is not null;

create index if not exists idx_esi_company_revenue_received
  on public.esi_company_revenue (received_on desc);

create index if not exists idx_esi_company_revenue_category
  on public.esi_company_revenue (category, received_on desc);

alter table public.esi_company_revenue enable row level security;
