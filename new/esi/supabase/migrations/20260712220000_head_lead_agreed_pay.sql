-- Lock agreed pay rate on the application when sending the payment agreement.
-- Pay = agreed_pay_cents_per_recruit × active managed testers / month.

alter table public.head_lead_applications
  add column if not exists agreed_pay_cents_per_recruit integer;

comment on column public.head_lead_applications.agreed_pay_cents_per_recruit is
  'Monthly pay cents per recruited+managed tester, set when agreement is sent. Copied to head_beta_leads on provision.';

alter table public.head_lead_applications
  drop constraint if exists head_lead_applications_agreed_pay_positive;

alter table public.head_lead_applications
  add constraint head_lead_applications_agreed_pay_positive
  check (
    agreed_pay_cents_per_recruit is null
    or agreed_pay_cents_per_recruit > 0
  );
