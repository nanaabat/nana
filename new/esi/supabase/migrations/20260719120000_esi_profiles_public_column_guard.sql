-- CRITICAL: esi_profiles_public_read allowed SELECT of the full row for any
-- onboarded profile, so PostgREST clients with the anon key could read
-- studio_note, default_vault_visibility, and pinned_project_ids.
-- Public HTML/API already sanitize these; close the direct-table path.

drop policy if exists esi_profiles_public_read on esi_profiles;

-- Owners keep full row access via esi_profiles_owner_all.
-- Public consumers (and optional client reads) use this projection only.
create or replace view public.esi_profiles_public as
select
  user_id,
  handle,
  display_name,
  bio,
  tagline,
  avatar_url,
  onboarding_complete,
  pulse_public,
  pulse_note,
  avatar_object_position,
  created_at,
  updated_at
from public.esi_profiles
where onboarding_complete = true;

comment on view public.esi_profiles_public is
  'Public-safe esi_profiles projection. Excludes studio_note, default_vault_visibility, pinned_project_ids.';

revoke all on public.esi_profiles_public from public;
grant select on public.esi_profiles_public to anon, authenticated, service_role;
