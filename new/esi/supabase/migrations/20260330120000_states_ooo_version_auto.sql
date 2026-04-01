-- Allow `auto` OOO tier (engine picks best bundle); desktop + API send ooo_version=auto.
alter table public.states
  drop constraint if exists states_ooo_version_check;

alter table public.states
  add constraint states_ooo_version_check
  check (
    ooo_version is null
    or ooo_version in ('auto', 'moment', 'echo', 'trace', 'snapshot', 'chronicle')
  );
