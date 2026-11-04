-- Referral codes for the open waitlist. Idempotent.
-- Creates the table when an older environment never applied it, then
-- gives every row a stable code from its id so share links survive a deploy.

create table if not exists public.waitlist_signups (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  tier text not null,
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint waitlist_signups_email_tier_unique unique (email, tier)
);

create index if not exists idx_waitlist_signups_tier on public.waitlist_signups (tier, created_at desc);

alter table public.waitlist_signups enable row level security;

alter table public.waitlist_signups
  add column if not exists referral_code text,
  add column if not exists referred_by text;

update public.waitlist_signups
set referral_code = substr(replace(id::text, '-', ''), 1, 12)
where referral_code is null;

create unique index if not exists waitlist_signups_referral_code_key
  on public.waitlist_signups (referral_code);

create index if not exists idx_waitlist_signups_referred_by
  on public.waitlist_signups (referred_by)
  where referred_by is not null;

grant select, insert, update, delete on table public.waitlist_signups to service_role;

drop policy if exists waitlist_signups_service_all on public.waitlist_signups;
create policy waitlist_signups_service_all
  on public.waitlist_signups
  for all
  to service_role
  using (true)
  with check (true);

notify pgrst, 'reload schema';
