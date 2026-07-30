-- Track when a moment's process chain was last appended to (Continue/Start process).
-- Explore sorts by greatest(created_at, process_updated_at) so continued posts resurface.

alter table esi_profile_moments
  add column if not exists process_updated_at timestamptz;

create index if not exists esi_profile_moments_process_updated_idx
  on esi_profile_moments (process_updated_at desc)
  where process_updated_at is not null;

comment on column esi_profile_moments.process_updated_at is
  'Set when the owner appends a process stamp after publish (Continue/Start process). Null when the post has never been continued.';
