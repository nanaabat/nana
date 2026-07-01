-- OOO ↔ Esi: same memory online and in Rhino (collaborators, forks, Time Machine).
-- See ooo/docs/esi-ooo-connect-plan.md

-- Maps OOO vault_id (proj_…) → Esi project UUID (one canonical link per vault).
create table if not exists public.ooo_vault_links (
  vault_id text primary key,
  esi_project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  fork_parent_vault_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ooo_vault_links_project_unique unique (esi_project_id)
);

create index if not exists idx_ooo_vault_links_owner on public.ooo_vault_links (owner_id);
create index if not exists idx_ooo_vault_links_fork on public.ooo_vault_links (fork_parent_vault_id);

alter table public.ooo_vault_links enable row level security;

drop policy if exists "Owners read own vault links" on public.ooo_vault_links;
create policy "Owners read own vault links"
  on public.ooo_vault_links for select
  using (auth.uid() = owner_id);

-- Branch / timeline labels for Time Machine lanes.
create table if not exists public.ooo_timeline_lanes (
  vault_id text not null,
  timeline_id text not null,
  label text not null,
  updated_at timestamptz not null default now(),
  primary key (vault_id, timeline_id)
);

alter table public.ooo_timeline_lanes enable row level security;

drop policy if exists "Read lanes for owned vaults" on public.ooo_timeline_lanes;
create policy "Read lanes for owned vaults"
  on public.ooo_timeline_lanes for select
  using (
    exists (
      select 1 from public.ooo_vault_links v
      where v.vault_id = ooo_timeline_lanes.vault_id and v.owner_id = auth.uid()
    )
  );

-- Mirror of OOO records → Esi Timeline / Time Machine (no geometry bytes).
create table if not exists public.ooo_moments (
  id uuid primary key default gen_random_uuid(),
  vault_id text not null,
  record_id text not null,
  timeline_id text not null default 'tl_main',
  label text,
  actor text,
  command text,
  branch_label text,
  owner_id uuid references auth.users(id) on delete set null,
  recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint ooo_moments_vault_record_unique unique (vault_id, record_id)
);

create index if not exists idx_ooo_moments_vault on public.ooo_moments (vault_id, recorded_at desc);
create index if not exists idx_ooo_moments_timeline on public.ooo_moments (vault_id, timeline_id, recorded_at desc);
create index if not exists idx_ooo_moments_owner on public.ooo_moments (owner_id, recorded_at desc);

alter table public.ooo_moments enable row level security;

drop policy if exists "Read moments for linked vaults" on public.ooo_moments;
create policy "Read moments for linked vaults"
  on public.ooo_moments for select
  using (
    exists (
      select 1 from public.ooo_vault_links v
      where v.vault_id = ooo_moments.vault_id and v.owner_id = auth.uid()
    )
  );

drop policy if exists "Insert moments for linked vaults" on public.ooo_moments;
create policy "Insert moments for linked vaults"
  on public.ooo_moments for insert
  with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.ooo_vault_links v
      where v.vault_id = ooo_moments.vault_id and v.owner_id = auth.uid()
    )
  );
