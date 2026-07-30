-- OOO staging index (v1): persisted stage/unstage + commit intent draft.

create table if not exists public.ooo_staged_sets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'open' check (status in ('open', 'committed', 'discarded')),
  name text null,
  base_state_id uuid null references public.states(id) on delete set null,
  intent_note text null,
  committed_state_id uuid null references public.states(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ooo_staged_sets_project_user_status
  on public.ooo_staged_sets(project_id, user_id, status, updated_at desc);

create table if not exists public.ooo_staged_items (
  id uuid primary key default gen_random_uuid(),
  staged_set_id uuid not null references public.ooo_staged_sets(id) on delete cascade,
  relative_path text not null,
  operation text not null default 'modified' check (operation in ('added', 'modified', 'deleted', 'renamed', 'moved')),
  role_hint text not null default 'other' check (role_hint in ('primary', 'preview', 'other')),
  staged boolean not null default true,
  source_sha256 text null,
  target_sha256 text null,
  source_storage_path text null,
  target_storage_path text null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (staged_set_id, relative_path)
);

create index if not exists idx_ooo_staged_items_set_staged
  on public.ooo_staged_items(staged_set_id, staged, updated_at desc);

alter table public.ooo_staged_sets enable row level security;
alter table public.ooo_staged_items enable row level security;

drop policy if exists "Users can read own staged sets" on public.ooo_staged_sets;
create policy "Users can read own staged sets"
  on public.ooo_staged_sets for select
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own staged sets" on public.ooo_staged_sets;
create policy "Users can insert own staged sets"
  on public.ooo_staged_sets for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can update own staged sets" on public.ooo_staged_sets;
create policy "Users can update own staged sets"
  on public.ooo_staged_sets for update
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can read own staged items" on public.ooo_staged_items;
create policy "Users can read own staged items"
  on public.ooo_staged_items for select
  using (
    exists (
      select 1
      from public.ooo_staged_sets s
      join public.projects p on p.id = s.project_id
      where s.id = staged_set_id
        and s.user_id = auth.uid()
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own staged items" on public.ooo_staged_items;
create policy "Users can insert own staged items"
  on public.ooo_staged_items for insert
  with check (
    exists (
      select 1
      from public.ooo_staged_sets s
      join public.projects p on p.id = s.project_id
      where s.id = staged_set_id
        and s.user_id = auth.uid()
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "Users can update own staged items" on public.ooo_staged_items;
create policy "Users can update own staged items"
  on public.ooo_staged_items for update
  using (
    exists (
      select 1
      from public.ooo_staged_sets s
      join public.projects p on p.id = s.project_id
      where s.id = staged_set_id
        and s.user_id = auth.uid()
        and p.owner_id = auth.uid()
    )
  );

drop trigger if exists set_ooo_staged_sets_updated_at on public.ooo_staged_sets;
create trigger set_ooo_staged_sets_updated_at
  before update on public.ooo_staged_sets
  for each row execute function public.set_updated_at();

drop trigger if exists set_ooo_staged_items_updated_at on public.ooo_staged_items;
create trigger set_ooo_staged_items_updated_at
  before update on public.ooo_staged_items
  for each row execute function public.set_updated_at();

