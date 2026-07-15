-- ForkPackage metadata on child vaults (ADR-016 / never hollow).
alter table public.projects
  add column if not exists fork_package jsonb,
  add column if not exists fork_credit jsonb,
  add column if not exists fork_license_accepted_at timestamptz;

comment on column public.projects.fork_package is
  'ForkPackage snapshot (host tip + history slice). Null if not a fork or legacy.';
comment on column public.projects.fork_credit is
  'Based on / Continued by credit line for foreign forks.';
comment on column public.projects.fork_license_accepted_at is
  'When the forker accepted the parent license (foreign forks).';
