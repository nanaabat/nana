-- Persist file path at commit-time for exact branch/path attribution.
alter table public.state_files
  add column if not exists source_relative_path text null;

create index if not exists idx_state_files_state_role_relpath
  on public.state_files(state_id, artifact_role, source_relative_path);
