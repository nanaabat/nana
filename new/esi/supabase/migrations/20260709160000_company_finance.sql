-- Company expense tracking + fundraising milestones (internal admin console).

create table if not exists public.esi_company_expenses (
  id uuid primary key default gen_random_uuid(),
  vendor text not null,
  category text not null,
  description text not null default '',
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'USD',
  incurred_on date not null,
  billing_cycle text not null default 'one_time',
  status text not null default 'paid',
  payment_method text,
  invoice_url text,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint esi_company_expenses_vendor_len check (char_length(vendor) between 1 and 120),
  constraint esi_company_expenses_category_check check (
    category in (
      'domain',
      'hosting',
      'database',
      'ai',
      'payments',
      'email',
      'tools',
      'marketing',
      'legal',
      'payroll',
      'other'
    )
  ),
  constraint esi_company_expenses_billing_cycle_check check (
    billing_cycle in ('one_time', 'monthly', 'yearly', 'usage')
  ),
  constraint esi_company_expenses_status_check check (
    status in ('planned', 'paid', 'due', 'canceled')
  ),
  constraint esi_company_expenses_currency_len check (char_length(currency) = 3),
  constraint esi_company_expenses_description_len check (char_length(description) <= 500),
  constraint esi_company_expenses_notes_len check (notes is null or char_length(notes) <= 2000),
  constraint esi_company_expenses_payment_method_len check (
    payment_method is null or char_length(payment_method) <= 80
  ),
  constraint esi_company_expenses_invoice_url_len check (
    invoice_url is null or char_length(invoice_url) <= 500
  )
);

create index if not exists idx_esi_company_expenses_incurred
  on public.esi_company_expenses (incurred_on desc);

create index if not exists idx_esi_company_expenses_category
  on public.esi_company_expenses (category, incurred_on desc);

create index if not exists idx_esi_company_expenses_status
  on public.esi_company_expenses (status, incurred_on desc);

alter table public.esi_company_expenses enable row level security;

create table if not exists public.esi_fundraising_milestones (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  round_type text not null default 'pre_seed',
  target_amount_cents integer not null check (target_amount_cents >= 0),
  raised_amount_cents integer not null default 0 check (raised_amount_cents >= 0),
  currency text not null default 'USD',
  status text not null default 'planned',
  target_date date,
  closed_date date,
  sort_order integer not null default 0,
  criteria text,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint esi_fundraising_milestones_title_len check (char_length(title) between 1 and 160),
  constraint esi_fundraising_milestones_round_check check (
    round_type in (
      'bootstrap',
      'friends_family',
      'pre_seed',
      'seed',
      'series_a',
      'grant',
      'revenue',
      'other'
    )
  ),
  constraint esi_fundraising_milestones_status_check check (
    status in ('planned', 'active', 'hit', 'missed', 'closed')
  ),
  constraint esi_fundraising_milestones_currency_len check (char_length(currency) = 3),
  constraint esi_fundraising_milestones_criteria_len check (
    criteria is null or char_length(criteria) <= 4000
  ),
  constraint esi_fundraising_milestones_notes_len check (
    notes is null or char_length(notes) <= 2000
  )
);

create index if not exists idx_esi_fundraising_milestones_sort
  on public.esi_fundraising_milestones (sort_order asc, created_at asc);

create index if not exists idx_esi_fundraising_milestones_status
  on public.esi_fundraising_milestones (status, target_date);

alter table public.esi_fundraising_milestones enable row level security;
