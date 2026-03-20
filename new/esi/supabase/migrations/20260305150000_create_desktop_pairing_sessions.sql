-- Esi MVP+: desktop pairing sessions for linking a project to a desktop client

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
