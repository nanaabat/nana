-- Performance cycles, review packets, checklist marks, tester discount entitlements.

create table if not exists public.esi_performance_cycles (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  starts_on date not null,
  ends_on date not null,
  status text not null default 'open',
  notes text,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint esi_performance_cycles_label_len check (char_length(label) between 1 and 120),
  constraint esi_performance_cycles_status check (status in ('open', 'calibrating', 'closed')),
  constraint esi_performance_cycles_range check (ends_on >= starts_on)
);

create table if not exists public.esi_performance_reviews (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.esi_performance_cycles(id) on delete cascade,
  subject_kind text not null,
  subject_key text not null,
  subject_label text,
  band text,
  checklist jsonb not null default '{}'::jsonb,
  submission jsonb not null default '{}'::jsonb,
  discount_percent integer,
  calibrated boolean not null default false,
  created_by text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint esi_performance_reviews_kind check (subject_kind in (
    'employee', 'tester', 'founder', 'advisor', 'vc_lens'
  )),
  constraint esi_performance_reviews_band check (
    band is null or band in ('needs_focus', 'developing', 'strong', 'exceptional')
  ),
  constraint esi_performance_reviews_discount check (
    discount_percent is null or (discount_percent >= 0 and discount_percent <= 100)
  ),
  constraint esi_performance_reviews_unique unique (cycle_id, subject_kind, subject_key)
);

create table if not exists public.esi_tester_discount_entitlements (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  cycle_id uuid references public.esi_performance_cycles(id) on delete set null,
  review_id uuid references public.esi_performance_reviews(id) on delete set null,
  band text not null,
  discount_percent integer not null,
  ladder_version text not null default '2026-07-v1',
  status text not null default 'earned',
  notes text,
  created_at timestamptz not null default now(),
  constraint esi_tester_discount_email_len check (char_length(email) between 3 and 200),
  constraint esi_tester_discount_band check (
    band in ('needs_focus', 'developing', 'strong', 'exceptional')
  ),
  constraint esi_tester_discount_pct check (discount_percent >= 0 and discount_percent <= 100),
  constraint esi_tester_discount_status check (status in ('earned', 'offered', 'redeemed', 'void'))
);

create index if not exists esi_tester_discount_email_idx
  on public.esi_tester_discount_entitlements (email, created_at desc);

alter table public.esi_performance_cycles enable row level security;
alter table public.esi_performance_reviews enable row level security;
alter table public.esi_tester_discount_entitlements enable row level security;

comment on table public.esi_performance_cycles is
  'Admin Performance console — review cycles.';
comment on table public.esi_performance_reviews is
  'Per-subject packet: checklist + narrative + band.';
comment on table public.esi_tester_discount_entitlements is
  'Future GA pricing offers earned via tester performance bands. Not live Stripe coupons until offered in writing.';
