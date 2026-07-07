-- OOO training governance + provenance foundation
-- Purpose: support consent-first training pipelines and creative-process traceability.

create table if not exists public.training_consent (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  project_id uuid null references public.projects(id) on delete cascade,
  state_id uuid null references public.states(id) on delete cascade,
  artifact_sha256 text null,
  decided_by_user_id uuid not null references auth.users(id) on delete cascade,
  decided_at timestamptz not null default now(),
  status text not null check (status in ('allow','deny','revoked')),
  scope text not null check (scope in ('analytics_only','internal_model_training','product_model_training')),
  legal_basis text null,
  retention_days integer null check (retention_days is null or retention_days > 0),
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_training_consent_org on public.training_consent(org_id, decided_at desc);
create index if not exists idx_training_consent_project on public.training_consent(project_id, decided_at desc);
create index if not exists idx_training_consent_state on public.training_consent(state_id, decided_at desc);
create index if not exists idx_training_consent_artifact on public.training_consent(artifact_sha256);

create table if not exists public.training_dataset_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  project_id uuid not null references public.projects(id) on delete cascade,
  state_id uuid not null references public.states(id) on delete cascade,
  source_artifact_sha256 text not null,
  source_storage_path text not null,
  source_mime_type text not null,
  source_role text not null check (source_role in ('primary','preview','derived_preview','metadata_sidecar')),
  derived_storage_path text null,
  derived_sha256 text null,
  derived_format text null,
  lane_key text null check (lane_key is null or lane_key in ('model','drawings','presentation','other')),
  ooo_version text null check (ooo_version is null or ooo_version in ('moment', 'echo', 'trace', 'snapshot', 'chronicle')),
  commit_message text null,
  consent_status text not null check (consent_status in ('allow','deny','revoked')),
  consent_scope text null check (consent_scope is null or consent_scope in ('analytics_only','internal_model_training','product_model_training')),
  eligible boolean not null default false,
  ingested_at timestamptz not null default now(),
  excluded_at timestamptz null,
  exclusion_reason text null,
  created_at timestamptz not null default now()
);

create index if not exists idx_training_items_org on public.training_dataset_items(org_id, ingested_at desc);
create index if not exists idx_training_items_project on public.training_dataset_items(project_id, ingested_at desc);
create index if not exists idx_training_items_state on public.training_dataset_items(state_id);
create index if not exists idx_training_items_eligible on public.training_dataset_items(eligible, ingested_at desc);
create index if not exists idx_training_items_source_sha on public.training_dataset_items(source_artifact_sha256);

create table if not exists public.provenance_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  project_id uuid not null references public.projects(id) on delete cascade,
  state_id uuid null references public.states(id) on delete set null,
  event_type text not null check (
    event_type in (
      'import',
      'commit',
      'restore',
      'derive_preview',
      'compare',
      'export',
      'agent_suggestion',
      'agent_accept',
      'agent_reject'
    )
  ),
  actor_user_id uuid null references auth.users(id) on delete set null,
  actor_type text not null check (actor_type in ('human','system','agent')),
  parent_state_id uuid null references public.states(id) on delete set null,
  child_state_id uuid null references public.states(id) on delete set null,
  source_artifact_sha256 text null,
  target_artifact_sha256 text null,
  lane_key text null check (lane_key is null or lane_key in ('model','drawings','presentation','other')),
  ooo_version text null check (ooo_version is null or ooo_version in ('moment', 'echo', 'trace', 'snapshot', 'chronicle')),
  tool_name text null,
  tool_version text null,
  client_surface text null,
  metadata jsonb not null default '{}'::jsonb,
  happened_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_provenance_org on public.provenance_events(org_id, happened_at desc);
create index if not exists idx_provenance_project on public.provenance_events(project_id, happened_at desc);
create index if not exists idx_provenance_state on public.provenance_events(state_id, happened_at desc);
create index if not exists idx_provenance_event_type on public.provenance_events(event_type, happened_at desc);

-- Security baseline: keep private by default under RLS.
alter table public.training_consent enable row level security;
alter table public.training_dataset_items enable row level security;
alter table public.provenance_events enable row level security;

drop policy if exists "Users can read own training consent" on public.training_consent;
create policy "Users can read own training consent"
  on public.training_consent for select
  using (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own training consent" on public.training_consent;
create policy "Users can insert own training consent"
  on public.training_consent for insert
  with check (
    decided_by_user_id = auth.uid()
    and (
      project_id is null
      or exists (
        select 1 from public.projects p
        where p.id = project_id
          and p.owner_id = auth.uid()
      )
    )
  );

drop policy if exists "Users can read own training dataset items" on public.training_dataset_items;
create policy "Users can read own training dataset items"
  on public.training_dataset_items for select
  using (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can read own provenance events" on public.provenance_events;
create policy "Users can read own provenance events"
  on public.provenance_events for select
  using (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );
