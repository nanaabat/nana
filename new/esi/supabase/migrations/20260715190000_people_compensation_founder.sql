-- Founder relationship + US employment compensation (salary, bonus, equity).

alter table public.esi_people
  drop constraint if exists esi_people_relationship_check;

alter table public.esi_people
  add constraint esi_people_relationship_check
  check (relationship in (
    'employee',
    'contractor',
    'intern',
    'advisor',
    'founder'
  ));

create table if not exists public.esi_people_compensation (
  person_id uuid primary key references public.esi_people(id) on delete cascade,
  employment_class text not null default 'w2',
  work_country text not null default 'US',
  work_state text,
  currency text not null default 'USD',
  base_salary_cents bigint,
  bonus_target_percent numeric(6,2),
  bonus_target_cents bigint,
  equity_type text not null default 'none',
  equity_percent numeric(8,4),
  equity_shares numeric(18,4),
  strike_price_cents bigint,
  vesting_months integer not null default 48,
  cliff_months integer not null default 12,
  vesting_start date,
  offer_letter_url text,
  usa_checklist jsonb not null default '{}'::jsonb,
  notes text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint esi_people_comp_class check (employment_class in (
    'w2', '1099', 'founder_equity', 'advisor_equity'
  )),
  constraint esi_people_comp_equity_type check (equity_type in (
    'none', 'options', 'rsu', 'shares', 'percent'
  )),
  constraint esi_people_comp_currency check (char_length(currency) between 3 and 8),
  constraint esi_people_comp_state_len check (
    work_state is null or char_length(work_state) between 2 and 40
  ),
  constraint esi_people_comp_notes_len check (
    notes is null or char_length(notes) <= 4000
  ),
  constraint esi_people_comp_vesting check (
    vesting_months between 0 and 120 and cliff_months between 0 and 60
  )
);

alter table public.esi_people_compensation enable row level security;

comment on table public.esi_people_compensation is
  'US employment / founder / advisor compensation: salary, bonus, equity vesting. Shown in People + Finance rollups.';
