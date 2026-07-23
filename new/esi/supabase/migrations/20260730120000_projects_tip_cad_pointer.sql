-- Durable tip CAD pointer so Chronicle Download does not depend on "latest N states" scans.
-- Updated on every POST /api/projects/[id]/ooo/tip-cad commit (or reuse).

alter table public.projects
  add column if not exists tip_state_id uuid references public.states(id) on delete set null,
  add column if not exists tip_filename text,
  add column if not exists tip_sha256 text,
  add column if not exists tip_byte_size bigint,
  add column if not exists tip_updated_at timestamptz;

create index if not exists idx_projects_tip_state_id
  on public.projects (tip_state_id)
  where tip_state_id is not null;

comment on column public.projects.tip_state_id is
  'Latest Echo tip CAD state (state_files primary) for Chronicle Download / Open Exact.';
