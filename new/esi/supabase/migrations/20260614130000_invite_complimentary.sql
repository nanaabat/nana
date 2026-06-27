-- Complimentary invite codes (bypass Stripe for internal / QA testing).
-- See PAYMENT-BETA.md

alter table public.invite_codes
  add column if not exists complimentary boolean not null default false;

alter table public.invite_codes
  add column if not exists reusable boolean not null default false;

-- Owner test bypass — also set ESI_BETA_COMPLIMENTARY_CODES=ESI-PILOT-TEST in Vercel for env-only use.
insert into public.invite_codes (code, cohort_id, note, complimentary, reusable)
values (
  'ESI-PILOT-TEST',
  'internal',
  'Pilot test bypass — no Stripe charge; reusable for payment-connection QA',
  true,
  true
)
on conflict (code) do update
set
  complimentary = excluded.complimentary,
  reusable = excluded.reusable,
  note = excluded.note;
