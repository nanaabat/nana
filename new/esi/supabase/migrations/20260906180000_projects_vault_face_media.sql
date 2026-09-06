-- Vault face: still or short video (cover_media_kind / cover_mime).
-- Applied on AWS RDS via scripts/apply-aws-projects-vault-face-media-migration.mjs

alter table public.projects
  add column if not exists cover_media_kind text,
  add column if not exists cover_mime text;

comment on column public.projects.cover_media_kind is
  'Vault face kind: image (default) or video for cover_preview_url.';
comment on column public.projects.cover_mime is
  'Mime type for the vault face (e.g. image/jpeg, video/mp4).';
