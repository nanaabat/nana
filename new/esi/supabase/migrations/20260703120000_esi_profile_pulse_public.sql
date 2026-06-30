-- Optional public pulse on designer profiles.

alter table esi_profiles
  add column if not exists pulse_public boolean not null default false;
