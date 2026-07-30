-- Phase B/A/C foundation: content-addressed objects + state file hash metadata.

create table if not exists public.cas_objects (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  hash_algo text not null check (hash_algo in ('sha256')),
  blob_hash text not null,
  byte_size bigint not null check (byte_size >= 0),
  storage_path text not null,
  mime_type text null,
  created_at timestamptz not null default now(),
  unique (owner_user_id, hash_algo, blob_hash, byte_size)
);

create index if not exists idx_cas_objects_owner_created_at
  on public.cas_objects(owner_user_id, created_at desc);

alter table public.state_files
  add column if not exists hash_algo text null check (hash_algo is null or hash_algo in ('sha256')),
  add column if not exists canonical_hash text null,
  add column if not exists semantic_hash text null,
  add column if not exists cas_object_id uuid null references public.cas_objects(id) on delete set null;

-- Existing schema created a unique storage_path; CAS dedupe needs shared storage paths across state rows.
alter table public.state_files
  drop constraint if exists state_files_storage_path_key;
drop index if exists state_files_storage_path_key;

create index if not exists idx_state_files_storage_path
  on public.state_files(storage_path);

create index if not exists idx_state_files_cas_object_id
  on public.state_files(cas_object_id);

