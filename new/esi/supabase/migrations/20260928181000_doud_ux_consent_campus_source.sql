-- Doud Campus terms are the yes. Allow that source on the consent row.

alter table public.doud_ux_consent
  drop constraint if exists doud_ux_consent_source_check;

alter table public.doud_ux_consent
  add constraint doud_ux_consent_source_check
  check (source in (
    'install_rhino',
    'install_illustrator',
    'install_mac',
    'settings',
    'reinstall',
    'doud_campus_terms'
  ));
