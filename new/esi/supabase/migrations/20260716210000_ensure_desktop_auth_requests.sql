-- Ensure desktop auth handoff table exists with full columns + service_role DML.
-- Idempotent: safe if restore / refresh-token / service-role-only migrations already ran.
-- Missing table is the usual cause of POST /api/desktop/auth/start → 500 "Failed to start desktop auth".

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
  supabase_access_token text null,
  supabase_refresh_token text null
);

alter table public.desktop_auth_requests
  add column if not exists supabase_access_token text null;

alter table public.desktop_auth_requests
  add column if not exists supabase_refresh_token text null;

create unique index if not exists idx_desktop_auth_requests_exchange_key_hash
  on public.desktop_auth_requests(exchange_key_hash);

create index if not exists idx_desktop_auth_requests_device_status
  on public.desktop_auth_requests(device_id, status, expires_at desc);

alter table public.desktop_auth_requests enable row level security;

drop policy if exists "Public can insert desktop auth requests" on public.desktop_auth_requests;
drop policy if exists "Public can read desktop auth requests" on public.desktop_auth_requests;
drop policy if exists "Public can update desktop auth requests" on public.desktop_auth_requests;

revoke all on table public.desktop_auth_requests from anon, authenticated;
grant select, insert, update, delete on table public.desktop_auth_requests to service_role;

-- updated_at trigger (no-op if set_updated_at missing in weird envs)
do $$
begin
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'set_updated_at'
  ) then
    drop trigger if exists set_desktop_auth_requests_updated_at on public.desktop_auth_requests;
    create trigger set_desktop_auth_requests_updated_at
      before update on public.desktop_auth_requests
      for each row execute function public.set_updated_at();
  end if;
end $$;
