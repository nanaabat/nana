-- Allow multi-artifact commits (Git-like staging): primary, preview, and additional vault files.

alter table public.state_files
  drop constraint if exists state_files_artifact_role_check;

alter table public.state_files
  add constraint state_files_artifact_role_check
  check (artifact_role in ('primary', 'preview', 'other'));
