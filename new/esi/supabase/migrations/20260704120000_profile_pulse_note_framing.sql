-- Pulse custom copy + image framing for profile and feed media.

alter table esi_profiles
  add column if not exists pulse_note text not null default '',
  add column if not exists avatar_object_position text not null default '50% 50%';

alter table esi_profile_moments
  add column if not exists media_object_position text not null default '50% 50%';
