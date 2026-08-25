-- II.I profile post pins (IG-style), separate from vault pinned_project_ids.
alter table public.esi_profile_moments
  add column if not exists pinned_at timestamptz null;

create index if not exists esi_profile_moments_user_pinned_at_idx
  on public.esi_profile_moments (user_id, pinned_at desc nulls last)
  where pinned_at is not null;

comment on column public.esi_profile_moments.pinned_at is
  'When set, post appears in profile Pinned tab (owner pins; max enforced in API).';
