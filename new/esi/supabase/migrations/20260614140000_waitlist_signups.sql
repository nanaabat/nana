-- Plan waitlist signups (Pro+, Plus, Teams, Enterprise).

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

-- Inserts via service role / API only.
