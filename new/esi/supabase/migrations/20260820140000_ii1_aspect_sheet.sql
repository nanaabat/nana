-- II.I feed frames and the CAD sheet linked on a process post.

alter table public.esi_profile_moments
  add column if not exists aspect text not null default 'square';

alter table public.esi_profile_moments
  drop constraint if exists esi_profile_moments_aspect_check;

alter table public.esi_profile_moments
  add constraint esi_profile_moments_aspect_check
  check (aspect in ('square', 'strip', 'portrait', 'landscape', 'story'));

comment on column public.esi_profile_moments.aspect is
  'Feed frame. square = 1:1. strip = IMAX 1.90:1. Same card width; height changes.';

alter table public.esi_profile_moments
  add column if not exists sheet_key text;

comment on column public.esi_profile_moments.sheet_key is
  'CAD sheet filename on the linked vault. Fork copies that vault, including this sheet.';
