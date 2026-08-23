-- Soft-hide II.I posts / process boards. No hard delete from product UI.
alter table public.esi_profile_moments
  add column if not exists archived_at timestamptz null;

create index if not exists esi_profile_moments_user_archived_idx
  on public.esi_profile_moments (user_id, archived_at);
