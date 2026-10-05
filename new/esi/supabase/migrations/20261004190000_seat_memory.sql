-- Seat memory: what a person did, never Line ciphertext or mesh bytes.
-- Storage and geometry caps are the paid seat pool.

create table if not exists public.ooo_memory_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  enterprise_id uuid,
  team_id uuid,
  surface text not null check (surface in ('vault', 'ii1', 'doud', 'line', 'office_hours')),
  action text not null check (char_length(action) between 1 and 40),
  project_id text,
  byte_size bigint,
  training boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_ooo_memory_events_team
  on public.ooo_memory_events (team_id, created_at);

create index if not exists idx_ooo_memory_events_enterprise
  on public.ooo_memory_events (enterprise_id, created_at);

create table if not exists public.ooo_training_consent (
  user_id uuid primary key,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz
);

alter table public.ooo_memory_events enable row level security;
alter table public.ooo_training_consent enable row level security;

drop policy if exists ooo_memory_events_select_own on public.ooo_memory_events;
create policy ooo_memory_events_select_own
  on public.ooo_memory_events for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists ooo_training_consent_select_own on public.ooo_training_consent;
create policy ooo_training_consent_select_own
  on public.ooo_training_consent for select
  to authenticated
  using (user_id = auth.uid());
