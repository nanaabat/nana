-- Seller collages for 2 and 3 faces. Missing column is swallowed in createProfileMoment.
alter table public.esi_profile_moments
  add column if not exists collage text
  check (collage is null or collage in ('ribbon', 'strip', 'tower'));

comment on column public.esi_profile_moments.collage is
  'How 2+ faces tile: ribbon follows the single-post ratio, strip is always a row, tower is always a stack.';
