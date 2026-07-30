-- First-month-free beta invite codes (Stripe trial_period_days at checkout).
-- Not complimentary: card required; first invoice is $0 via trial.

alter table public.invite_codes
  add column if not exists first_month_free boolean not null default false;

comment on column public.invite_codes.first_month_free is
  'When true, Pro Beta checkout starts a 30-day Stripe trial (first month free). Card still required.';

create index if not exists invite_codes_first_month_free_idx
  on public.invite_codes (first_month_free)
  where first_month_free = true and redeemed_by is null and revoked_at is null;
