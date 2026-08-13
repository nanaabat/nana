-- Echo desktop refresh reuse ledger (Law 8).
-- Apply on BOTH esi-test and tryesi.com Supabase projects.
--
-- Supabase rotates refresh tokens. A second POST of the previous token
-- returns "already used" and can revoke the whole family. CAD hosts share
-- ~/.esi, so that race (or a missed persist) hard-locks Connect.
-- POST /api/desktop/auth/refresh consults this table BEFORE calling GoTrue.
-- Service role only. Never expose to anon / authenticated.

create table if not exists public.echo_desktop_refresh_reuse (
  token_hash text primary key,
  successor_access_token text not null,
  successor_refresh_token text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists echo_desktop_refresh_reuse_expires_at_idx
  on public.echo_desktop_refresh_reuse (expires_at);

alter table public.echo_desktop_refresh_reuse enable row level security;

revoke all on table public.echo_desktop_refresh_reuse from anon, authenticated;
grant select, insert, update, delete on table public.echo_desktop_refresh_reuse to service_role;
