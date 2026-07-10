-- ORWD Future: per-vault training store for pattern models + memory blobs.
-- Geometry stays on OOO Core pool; this table holds model weights / indexes / example packs.
-- See: new/esi/docs/ooo-orwd-pattern-learning.md · ooo/docs/storage.md (Memory Index)

-- ---------------------------------------------------------------------------
-- Content-addressed training blobs (embeddings, weight shards, example packs)
-- ---------------------------------------------------------------------------
create table if not exists public.ooo_orwd_training_blobs (
  id uuid primary key default gen_random_uuid(),
  content_hash text not null,
  byte_length bigint not null check (byte_length >= 0),
  mime_type text not null default 'application/octet-stream',
  kind text not null check (
    kind in (
      'pattern_model_json',
      'embedding_index',
      'descriptor_shard',
      'example_pack',
      'weight_shard',
      'other'
    )
  ),
  storage_backend text not null default 'supabase_storage'
    check (storage_backend in ('inline_jsonb', 'supabase_storage', 'cas_objects', 'external')),
  -- Small payloads (v0 bigram JSON) may live inline; large ones use storage_path / cas_object_id.
  -- cas_object_id is a soft reference (no FK) so this migration works when cas_objects is absent.
  inline_json jsonb null,
  storage_path text null,
  cas_object_id uuid null,
  created_at timestamptz not null default now(),
  unique (content_hash)
);

create index if not exists idx_ooo_orwd_training_blobs_kind
  on public.ooo_orwd_training_blobs(kind, created_at desc);

-- ---------------------------------------------------------------------------
-- Per-vault ORWD pattern / Future model versions (one active row per version)
-- ---------------------------------------------------------------------------
create table if not exists public.ooo_orwd_pattern_models (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  vault_id text null,
  model_version text not null,
  learning_lane text not null default 'bigram-v0'
    check (learning_lane in ('bigram-v0', 'change-summary-v1', 'embedding-v2', 'outcome-v3', 'other')),
  status text not null default 'ready'
    check (status in ('training', 'ready', 'stale', 'failed', 'archived')),
  history_count integer not null default 0 check (history_count >= 0),
  transition_count integer not null default 0 check (transition_count >= 0),
  -- v0: full bigram JSON here; later versions may point at blob_id only.
  model_json jsonb null,
  blob_id uuid null references public.ooo_orwd_training_blobs(id) on delete set null,
  trained_at timestamptz not null default now(),
  trained_by_user_id uuid null references auth.users(id) on delete set null,
  source_head_record_id text null,
  consent_scope text null
    check (
      consent_scope is null
      or consent_scope in ('analytics_only', 'internal_model_training', 'product_model_training')
    ),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, model_version)
);

create index if not exists idx_ooo_orwd_pattern_models_project
  on public.ooo_orwd_pattern_models(project_id, trained_at desc);
create index if not exists idx_ooo_orwd_pattern_models_vault
  on public.ooo_orwd_pattern_models(vault_id, trained_at desc)
  where vault_id is not null;
create index if not exists idx_ooo_orwd_pattern_models_lane
  on public.ooo_orwd_pattern_models(learning_lane, status);

-- ---------------------------------------------------------------------------
-- Training examples / outcomes (Future v3 accept-reject fine-tune corpus)
-- ---------------------------------------------------------------------------
create table if not exists public.ooo_orwd_training_examples (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  vault_id text null,
  model_version text not null,
  example_kind text not null default 'suggest_outcome'
    check (
      example_kind in (
        'chronicle_frame',
        'suggest_outcome',
        'land_accept',
        'land_reject',
        'descriptor_pair',
        'other'
      )
    ),
  prev_record_id text null,
  next_record_id text null,
  prev_token text null,
  next_token text null,
  outcome text null check (outcome is null or outcome in ('accept', 'reject', 'ignore', 'land')),
  evidence jsonb not null default '{}'::jsonb,
  blob_id uuid null references public.ooo_orwd_training_blobs(id) on delete set null,
  actor_user_id uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_ooo_orwd_training_examples_project
  on public.ooo_orwd_training_examples(project_id, created_at desc);
create index if not exists idx_ooo_orwd_training_examples_kind
  on public.ooo_orwd_training_examples(example_kind, created_at desc);
create index if not exists idx_ooo_orwd_training_examples_model
  on public.ooo_orwd_training_examples(project_id, model_version);

-- ---------------------------------------------------------------------------
-- RLS — project members (same helper as Mist vault ACL)
-- ---------------------------------------------------------------------------
alter table public.ooo_orwd_training_blobs enable row level security;
alter table public.ooo_orwd_pattern_models enable row level security;
alter table public.ooo_orwd_training_examples enable row level security;

-- Blobs are referenced from project-scoped models; allow read when any linked model is readable.
drop policy if exists "Read ORWD training blobs for member projects" on public.ooo_orwd_training_blobs;
create policy "Read ORWD training blobs for member projects"
  on public.ooo_orwd_training_blobs for select
  using (
    exists (
      select 1
      from public.ooo_orwd_pattern_models m
      where m.blob_id = ooo_orwd_training_blobs.id
        and public.user_can_access_project_ooo(m.project_id)
    )
    or exists (
      select 1
      from public.ooo_orwd_training_examples e
      where e.blob_id = ooo_orwd_training_blobs.id
        and public.user_can_access_project_ooo(e.project_id)
    )
  );

drop policy if exists "Insert ORWD training blobs for members" on public.ooo_orwd_training_blobs;
create policy "Insert ORWD training blobs for members"
  on public.ooo_orwd_training_blobs for insert
  with check (auth.uid() is not null);

drop policy if exists "Read ORWD pattern models for members" on public.ooo_orwd_pattern_models;
create policy "Read ORWD pattern models for members"
  on public.ooo_orwd_pattern_models for select
  using (public.user_can_access_project_ooo(project_id));

drop policy if exists "Upsert ORWD pattern models for members" on public.ooo_orwd_pattern_models;
create policy "Upsert ORWD pattern models for members"
  on public.ooo_orwd_pattern_models for insert
  with check (public.user_can_access_project_ooo(project_id));

drop policy if exists "Update ORWD pattern models for members" on public.ooo_orwd_pattern_models;
create policy "Update ORWD pattern models for members"
  on public.ooo_orwd_pattern_models for update
  using (public.user_can_access_project_ooo(project_id))
  with check (public.user_can_access_project_ooo(project_id));

drop policy if exists "Read ORWD training examples for members" on public.ooo_orwd_training_examples;
create policy "Read ORWD training examples for members"
  on public.ooo_orwd_training_examples for select
  using (public.user_can_access_project_ooo(project_id));

drop policy if exists "Insert ORWD training examples for members" on public.ooo_orwd_training_examples;
create policy "Insert ORWD training examples for members"
  on public.ooo_orwd_training_examples for insert
  with check (public.user_can_access_project_ooo(project_id));

comment on table public.ooo_orwd_training_blobs is
  'ORWD Future: content-addressed training artifacts (pattern JSON, embeddings, weight shards).';
comment on table public.ooo_orwd_pattern_models is
  'ORWD Future: per-vault trained pattern/Future models keyed by model_version.';
comment on table public.ooo_orwd_training_examples is
  'ORWD Future: suggest/Land outcome examples for ranking fine-tune (v3).';
