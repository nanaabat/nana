-- Paid beta: invite codes, Stripe subscriptions, product analytics.
-- See ooo/docs/esi-paid-beta-launch.md

-- ---------------------------------------------------------------------------
-- Invite codes (admin-created; redeemed once at checkout)
-- ---------------------------------------------------------------------------
create table if not exists public.invite_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  cohort_id text,
  note text,
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint invite_codes_code_unique unique (code)
);

create index if not exists idx_invite_codes_code on public.invite_codes (lower(code));
create index if not exists idx_invite_codes_cohort on public.invite_codes (cohort_id);

alter table public.invite_codes enable row level security;

-- No direct client access; server uses service role for validate/redeem.

-- ---------------------------------------------------------------------------
-- User subscriptions (mirrors Stripe webhook state)
-- ---------------------------------------------------------------------------
create table if not exists public.user_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text,
  stripe_subscription_id text,
  status text not null default 'incomplete',
  current_period_end timestamptz,
  invite_code_id uuid references public.invite_codes(id) on delete set null,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_subscriptions_stripe_customer_unique unique (stripe_customer_id),
  constraint user_subscriptions_stripe_subscription_unique unique (stripe_subscription_id)
);

create index if not exists idx_user_subscriptions_status on public.user_subscriptions (status);

alter table public.user_subscriptions enable row level security;

drop policy if exists "Users can read own subscription" on public.user_subscriptions;
create policy "Users can read own subscription"
  on public.user_subscriptions for select
  using (auth.uid() = user_id);

-- Inserts/updates via service role (webhooks) only.

-- ---------------------------------------------------------------------------
-- Analytics events (no mesh / record bodies)
-- ---------------------------------------------------------------------------
create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  event text not null,
  props jsonb not null default '{}'::jsonb,
  cohort_id text,
  invite_code_id uuid references public.invite_codes(id) on delete set null,
  subscription_status text,
  connector text,
  created_at timestamptz not null default now()
);

create index if not exists idx_analytics_events_user on public.analytics_events (user_id, created_at desc);
create index if not exists idx_analytics_events_event on public.analytics_events (event, created_at desc);
create index if not exists idx_analytics_events_created on public.analytics_events (created_at desc);

alter table public.analytics_events enable row level security;

drop policy if exists "Users can insert own analytics events" on public.analytics_events;
create policy "Users can insert own analytics events"
  on public.analytics_events for insert
  with check (auth.uid() = user_id);

-- Reads: service role / admin dashboard only.
