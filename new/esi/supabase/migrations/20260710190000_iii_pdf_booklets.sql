-- II.I free public moments: PDF booklets + page list for flip viewer.

alter table esi_profile_moments
  drop constraint if exists esi_profile_moments_media_kind_check;

alter table esi_profile_moments
  add constraint esi_profile_moments_media_kind_check
  check (media_kind is null or media_kind in ('photo', 'video', 'pdf'));

alter table esi_profile_moments
  add column if not exists booklet_pages jsonb;
