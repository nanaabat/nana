-- Product stages (Beta / Final) + company targets for Ops To-do station.

alter table public.esi_ops_todos
  drop constraint if exists esi_ops_todos_category_check;

alter table public.esi_ops_todos
  add constraint esi_ops_todos_category_check
  check (category in (
    'meetings',
    'operations',
    'engineering',
    'mvp_today',
    'stage_beta',
    'stage_final',
    'people_testers',
    'issues',
    'other'
  ));

create table if not exists public.esi_ops_company_targets (
  id text primary key default 'default'
    check (id = 'default'),
  current_stage text not null default 'mvp'
    check (current_stage in ('mvp', 'beta', 'final')),
  funding_target_cents bigint not null default 0
    check (funding_target_cents >= 0),
  funding_raised_cents bigint not null default 0
    check (funding_raised_cents >= 0),
  monthly_income_target_cents bigint not null default 0
    check (monthly_income_target_cents >= 0),
  monthly_income_current_cents bigint not null default 0
    check (monthly_income_current_cents >= 0),
  customers_target integer not null default 0
    check (customers_target >= 0),
  customers_current integer not null default 0
    check (customers_current >= 0),
  notes text,
  updated_by text,
  updated_at timestamptz not null default now(),
  constraint esi_ops_company_targets_notes_len
    check (notes is null or char_length(notes) <= 4000),
  constraint esi_ops_company_targets_updated_by_len
    check (updated_by is null or char_length(updated_by) <= 200)
);

insert into public.esi_ops_company_targets (id)
values ('default')
on conflict (id) do nothing;

alter table public.esi_ops_company_targets enable row level security;

revoke all on table public.esi_ops_company_targets from anon, authenticated;
grant select, insert, update, delete on table public.esi_ops_company_targets to service_role;
