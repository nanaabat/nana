-- Object index for the AWS S3 object store (replaces storage.objects as the app's
-- file listing). One row per logical bucket + path. legacy_version is set for rows
-- copied from the Supabase Storage API (key {tenant}/{bucket}/{name}/{version} in the
-- legacy bucket); new S3 writes leave it null (key {prefix}/{bucket}/{name}).
-- Service role only: no anon / authenticated policies.

create table if not exists public.esi_object_index (
  id uuid primary key default gen_random_uuid(),
  bucket text not null,
  name text not null,
  size bigint,
  content_type text,
  legacy_version text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bucket, name)
);

create index if not exists esi_object_index_bucket_name_prefix_idx
  on public.esi_object_index (bucket, name text_pattern_ops);

create index if not exists esi_object_index_bucket_updated_idx
  on public.esi_object_index (bucket, updated_at desc);

alter table public.esi_object_index enable row level security;

comment on table public.esi_object_index is
  'Esi object store index (S3 direct). legacy_version != null means the bytes still sit under the old Storage API key.';

-- Seed from the Storage API catalog when it exists (idempotent).
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'storage' and table_name = 'objects'
  ) then
    insert into public.esi_object_index (bucket, name, size, content_type, legacy_version, metadata, created_at, updated_at)
    select
      o.bucket_id,
      o.name,
      nullif(o.metadata->>'size', '')::bigint,
      o.metadata->>'mimetype',
      o.version,
      coalesce(o.metadata, '{}'::jsonb),
      coalesce(o.created_at, now()),
      coalesce(o.updated_at, o.created_at, now())
    from storage.objects o
    where o.name is not null and o.bucket_id is not null
    on conflict (bucket, name) do nothing;
  end if;
end $$;

notify pgrst, 'reload schema';
