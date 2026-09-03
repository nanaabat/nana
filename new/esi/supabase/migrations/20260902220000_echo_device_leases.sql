-- Echo device leases (Law 8). AWS RDS home for CAD parking permits.
-- Apply with: node scripts/apply-aws-echo-device-leases-migration.mjs
--            node scripts/apply-aws-echo-device-leases-migration.mjs --also-main
--
-- Website login stays AWS GoTrue. This table is "this PC may use Echo"
-- until Sign Out or revoke. CAD remints Core from the lease, not a
-- rotating GoTrue refresh token.

create table if not exists public.echo_device_leases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  user_email text,
  host_profile text not null,
  device_id text not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists echo_device_leases_active_device_idx
  on public.echo_device_leases (user_id, host_profile, device_id)
  where revoked_at is null;

create index if not exists echo_device_leases_user_idx
  on public.echo_device_leases (user_id, host_profile);

create index if not exists echo_device_leases_expires_idx
  on public.echo_device_leases (expires_at)
  where revoked_at is null;

alter table public.echo_device_leases enable row level security;

revoke all on table public.echo_device_leases from anon, authenticated;
grant select, insert, update, delete on table public.echo_device_leases to service_role;
