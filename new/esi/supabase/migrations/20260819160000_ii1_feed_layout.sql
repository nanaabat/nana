-- Feed look for multi-lane posts: single main + matrix, or 3-up triptych.

alter table public.esi_profile_moments
  add column if not exists feed_layout text not null default 'single'
  check (feed_layout in ('single', 'triptych'));

comment on column public.esi_profile_moments.feed_layout is
  'How the card looks on Explore: single focal media, or 3-up triptych of T lanes.';
