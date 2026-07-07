-- Persist OOO model version selected at commit time.
alter table public.states
  add column if not exists ooo_version text null;

-- Ensure only known OOO version names are stored (or null for legacy rows).
alter table public.states
  drop constraint if exists states_ooo_version_check;

alter table public.states
  add constraint states_ooo_version_check
  check (
    ooo_version is null
    or ooo_version in ('moment', 'echo', 'trace', 'snapshot', 'chronicle')
  );
