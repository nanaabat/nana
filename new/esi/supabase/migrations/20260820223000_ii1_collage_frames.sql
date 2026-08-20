-- Named triptych frames at post time. Same set for portrait and landscape.
alter table public.esi_profile_moments
  drop constraint if exists esi_profile_moments_collage_check;

alter table public.esi_profile_moments
  add constraint esi_profile_moments_collage_check
  check (
    collage is null
    or collage in ('ribbon', 'strip', 'tower', 'hero-right', 'cap', 'base')
  );

comment on column public.esi_profile_moments.collage is
  'Collage frame: strip=horizontal, tower=vertical, ribbon=board left, hero-right=board right, cap=one over two, base=two over one.';
