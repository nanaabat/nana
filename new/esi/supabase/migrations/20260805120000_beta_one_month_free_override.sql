-- Admin Applications Inbox: waive Pro Beta for one month (complimentary / no Stripe).
-- Flag can be set while pending; applied to the invite on accept. If already accepted,
-- grant converts the assigned invite and activates a 30-day complimentary seat when the
-- auth user exists.

alter table public.beta_code_requests
  add column if not exists one_month_free_override boolean not null default false;

alter table public.beta_code_requests
  add column if not exists one_month_free_granted_at timestamptz;

comment on column public.beta_code_requests.one_month_free_override is
  'Admin: 1-month free override (complimentary invite / waived seat). Queued until accept if not yet provisioned.';

comment on column public.beta_code_requests.one_month_free_granted_at is
  'When admin last set the one-month free override.';

create index if not exists beta_code_requests_one_month_free_override_idx
  on public.beta_code_requests (one_month_free_override)
  where one_month_free_override = true;
