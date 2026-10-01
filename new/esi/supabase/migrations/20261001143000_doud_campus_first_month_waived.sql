-- Admin can waive the first month of a Doud Campus plan.
-- Checkout still saves a card. Stripe charges $0 today, then the plan price.

alter table public.doud_campus_signups
  add column if not exists first_month_waived_at timestamptz;

alter table public.doud_campus_signups
  add column if not exists first_month_waived_by text;

comment on column public.doud_campus_signups.first_month_waived_at is
  'When staff waived the first month. Checkout starts a 30-day Stripe trial.';

comment on column public.doud_campus_signups.first_month_waived_by is
  'Admin email that waived the first month.';
