-- GOS (Geometry Object Store): intentional CAD sheet moments (Seals).
-- Pieces live in cas_objects; moments point at chunk manifests.

create table if not exists public.gos_moments (
  id uuid primary key default gen_random_uuid(),
  vault_id uuid not null references public.projects(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  parent_moment_id uuid null references public.gos_moments(id) on delete set null,
  label text not null check (char_length(trim(label)) > 0 and char_length(label) <= 500),
  sheet_key text not null check (char_length(trim(sheet_key)) > 0 and char_length(sheet_key) <= 512),
  mode text not null default 'sheet_file' check (mode in ('sheet_file')),
  manifest jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_gos_moments_vault_created
  on public.gos_moments (vault_id, created_at desc);

create index if not exists idx_gos_moments_vault_sheet_created
  on public.gos_moments (vault_id, sheet_key, created_at desc);

create index if not exists idx_gos_moments_created_by
  on public.gos_moments (created_by, created_at desc);

alter table public.gos_moments enable row level security;

drop policy if exists "Users can read own gos_moments" on public.gos_moments;
drop policy if exists "Users can insert own gos_moments" on public.gos_moments;
drop policy if exists "Users can delete own gos_moments" on public.gos_moments;

create policy "Users can read own gos_moments"
  on public.gos_moments for select
  using (auth.uid() = created_by);

create policy "Users can insert own gos_moments"
  on public.gos_moments for insert
  with check (auth.uid() = created_by);

create policy "Users can delete own gos_moments"
  on public.gos_moments for delete
  using (auth.uid() = created_by);

comment on table public.gos_moments is
  'GOS Seals: append-only CAD sheet moments with content-addressed chunk manifests.';
