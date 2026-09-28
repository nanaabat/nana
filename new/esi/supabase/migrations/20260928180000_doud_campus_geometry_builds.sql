-- Geometry training index for Doud Campus. Hashes and refs only. No mesh, no identity columns.

create table if not exists public.doud_campus_geometry_builds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  kind text not null,
  host text,
  command text,
  vault_id text,
  project_id text,
  content_hash text,
  object_count integer,
  byte_size bigint,
  captured_at timestamptz not null default now(),
  constraint doud_campus_geometry_kind_len check (char_length(kind) between 1 and 64),
  constraint doud_campus_geometry_hash_len check (content_hash is null or char_length(content_hash) <= 128)
);

create index if not exists idx_doud_campus_geometry_user
  on public.doud_campus_geometry_builds (user_id, captured_at desc);

create index if not exists idx_doud_campus_geometry_captured
  on public.doud_campus_geometry_builds (captured_at desc);

comment on table public.doud_campus_geometry_builds is
  'Campus geometry index for later model training. Content hashes and counts. Mesh bytes stay in the vault store.';

alter table public.doud_campus_geometry_builds enable row level security;

grant select, insert, update, delete on table public.doud_campus_geometry_builds to service_role;

drop policy if exists doud_campus_geometry_builds_service_all on public.doud_campus_geometry_builds;
create policy doud_campus_geometry_builds_service_all
  on public.doud_campus_geometry_builds
  for all
  to service_role
  using (true)
  with check (true);

notify pgrst, 'reload schema';
