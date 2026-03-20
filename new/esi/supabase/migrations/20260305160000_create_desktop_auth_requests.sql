-- Esi MVP+: desktop auth handoff request storage for Electron sign-in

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
  exchanged_at timestamptz null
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
