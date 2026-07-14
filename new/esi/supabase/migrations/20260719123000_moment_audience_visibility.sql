-- Widen moment visibility for Explore posts: everyone (public), followers, friends.
-- Private stays author-only. Requires esi_social_edges (20260713180000).

alter table public.esi_profile_moments
  drop constraint if exists esi_profile_moments_visibility_check;

alter table public.esi_profile_moments
  add constraint esi_profile_moments_visibility_check
  check (visibility in ('public', 'private', 'followers', 'friends'));

drop policy if exists esi_profile_moments_public_read on public.esi_profile_moments;
drop policy if exists esi_profile_moments_followers_read on public.esi_profile_moments;
drop policy if exists esi_profile_moments_friends_read on public.esi_profile_moments;

create policy esi_profile_moments_public_read on public.esi_profile_moments
  for select using (
    visibility = 'public'
    and exists (
      select 1 from esi_profiles p
      where p.user_id = esi_profile_moments.user_id
        and p.onboarding_complete = true
    )
  );

create policy esi_profile_moments_followers_read on public.esi_profile_moments
  for select using (
    visibility = 'followers'
    and auth.uid() is not null
    and exists (
      select 1 from esi_profiles p
      where p.user_id = esi_profile_moments.user_id
        and p.onboarding_complete = true
    )
    and exists (
      select 1 from esi_social_edges e
      where e.from_user_id = auth.uid()
        and e.to_user_id = esi_profile_moments.user_id
        and e.edge_type = 'following'
    )
  );

create policy esi_profile_moments_friends_read on public.esi_profile_moments
  for select using (
    visibility = 'friends'
    and auth.uid() is not null
    and exists (
      select 1 from esi_profiles p
      where p.user_id = esi_profile_moments.user_id
        and p.onboarding_complete = true
    )
    and exists (
      select 1 from esi_social_edges e
      where e.from_user_id = auth.uid()
        and e.to_user_id = esi_profile_moments.user_id
        and e.edge_type = 'friend'
    )
  );
