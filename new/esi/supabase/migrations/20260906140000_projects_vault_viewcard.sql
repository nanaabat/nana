-- Vault Universe viewcard: last Seal studio still (Pinterest-style face).
-- Written on studio viewport attach; list APIs read the column (no storage hunt).

alter table public.projects
  add column if not exists cover_preview_url text,
  add column if not exists cover_record_id text,
  add column if not exists cover_updated_at timestamptz;

create index if not exists idx_projects_cover_updated_at
  on public.projects (cover_updated_at desc nulls last)
  where cover_preview_url is not null;

comment on column public.projects.cover_preview_url is
  'Vault viewcard URL (Seal studio still preview path) for Universe / profile grids.';
comment on column public.projects.cover_record_id is
  'ooo client_event_id / tip record for the Seal face on cover_preview_url.';
