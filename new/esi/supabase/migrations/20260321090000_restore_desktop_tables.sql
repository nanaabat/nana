-- Restore desktop app support tables (Electron auth handoff + project pairing codes).
-- The earlier migration 20260320140000_drop_desktop_tables.sql removed these.
--
-- This migration also adds the minimal storage required for the desktop exchange flow:
-- we store the Supabase access token so the desktop can use it as `Authorization: Bearer <token>`
-- for subsequent `/api/projects/*` and `/api/desktop/pairing/claim` requests.

-- ---------- desktop_auth_requests ----------
create table if not exists public.desktop_auth_requests (
  id uuid primary key default gen_random_uuid(),
  device_id text not null,
  exchange_key_hash text not null,
  user_id uuid null references auth.users(id) on delete set null,
  user_email text null,
  user_display_name text null,
  status text not null default 'pending' check (status in ('pending', 'authenticated', 'exchanged', 'expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null,
  authenticated_at timestamptz null,
  exchanged_at timestamptz null,

  -- Desktop exchange result: Supabase access token that the desktop can use for RLS.
  supabase_access_token text null
);

create unique index if not exists idx_desktop_auth_requests_exchange_key_hash
  on public.desktop_auth_requests(exchange_key_hash);

create index if not exists idx_desktop_auth_requests_device_status
  on public.desktop_auth_requests(device_id, status, expires_at desc);

alter table public.desktop_auth_requests enable row level security;

drop policy if exists "Public can insert desktop auth requests" on public.desktop_auth_requests;
create policy "Public can insert desktop auth requests"
  on public.desktop_auth_requests for insert
  with check (true);

drop policy if exists "Public can read desktop auth requests" on public.desktop_auth_requests;
create policy "Public can read desktop auth requests"
  on public.desktop_auth_requests for select
  using (expires_at > now());

drop policy if exists "Public can update desktop auth requests" on public.desktop_auth_requests;
create policy "Public can update desktop auth requests"
  on public.desktop_auth_requests for update
  using (expires_at > now())
  with check (expires_at > now());

drop trigger if exists set_desktop_auth_requests_updated_at on public.desktop_auth_requests;
create trigger set_desktop_auth_requests_updated_at
  before update on public.desktop_auth_requests
  for each row execute function public.set_updated_at();

-- ---------- desktop_pairing_sessions ----------
create table if not exists public.desktop_pairing_sessions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  pairing_code text not null,
  status text not null default 'pending' check (status in ('pending', 'claimed', 'revoked', 'expired')),
  device_name text null,
  device_id text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null,
  claimed_at timestamptz null,
  revoked_at timestamptz null
);

create unique index if not exists idx_desktop_pairing_sessions_pairing_code
  on public.desktop_pairing_sessions(pairing_code);

create index if not exists idx_desktop_pairing_sessions_owner_project
  on public.desktop_pairing_sessions(owner_id, project_id, created_at desc);

create index if not exists idx_desktop_pairing_sessions_project_status
  on public.desktop_pairing_sessions(project_id, status, expires_at desc);

alter table public.desktop_pairing_sessions enable row level security;

drop policy if exists "Users can read own desktop pairing sessions" on public.desktop_pairing_sessions;
create policy "Users can read own desktop pairing sessions"
  on public.desktop_pairing_sessions for select
  using (auth.uid() = owner_id);

drop policy if exists "Users can insert own desktop pairing sessions" on public.desktop_pairing_sessions;
create policy "Users can insert own desktop pairing sessions"
  on public.desktop_pairing_sessions for insert
  with check (auth.uid() = owner_id);

drop policy if exists "Users can update own desktop pairing sessions" on public.desktop_pairing_sessions;
create policy "Users can update own desktop pairing sessions"
  on public.desktop_pairing_sessions for update
  using (auth.uid() = owner_id);

drop policy if exists "Users can delete own desktop pairing sessions" on public.desktop_pairing_sessions;
create policy "Users can delete own desktop pairing sessions"
  on public.desktop_pairing_sessions for delete
  using (auth.uid() = owner_id);

drop trigger if exists set_desktop_pairing_sessions_updated_at on public.desktop_pairing_sessions;
create trigger set_desktop_pairing_sessions_updated_at
  before update on public.desktop_pairing_sessions
  for each row execute function public.set_updated_at();

