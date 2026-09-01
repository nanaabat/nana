-- Vault core schema: canonical vault_id, first-class sheets + Current, threads, GOS immutability.
-- See docs/vault-core-model.md and lib/vault/core-model.ts

-- 1. Canonical vault_id on projects (mirrors ooo_vault_links.vault_id)
alter table public.projects
  add column if not exists canonical_vault_id text;

create unique index if not exists projects_canonical_vault_id_uidx
  on public.projects (canonical_vault_id)
  where canonical_vault_id is not null;

update public.projects p
set canonical_vault_id = v.vault_id
from public.ooo_vault_links v
where v.esi_project_id = p.id
  and (p.canonical_vault_id is null or p.canonical_vault_id is distinct from v.vault_id);

create or replace function public.sync_project_canonical_vault_id()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.projects
  set canonical_vault_id = new.vault_id,
      updated_at = now()
  where id = new.esi_project_id;
  return new;
end;
$$;

drop trigger if exists ooo_vault_links_sync_canonical on public.ooo_vault_links;
create trigger ooo_vault_links_sync_canonical
  after insert or update of vault_id, esi_project_id on public.ooo_vault_links
  for each row execute function public.sync_project_canonical_vault_id();

comment on column public.projects.canonical_vault_id is
  'Immutable OOO vault id (proj_*). Same as ooo_vault_links.vault_id. Web projects.id is internal FK only.';

-- 2. First-class vault sheets with explicit Current seal
create table if not exists public.vault_sheets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  canonical_vault_id text not null,
  sheet_key text not null check (char_length(trim(sheet_key)) > 0 and char_length(sheet_key) <= 512),
  sheet_kind text not null default 'cad'
    check (sheet_kind in ('geometry', 'cad', 'code', 'image', 'video', 'pdf', 'simulation', 'other')),
  seal_engine text not null default 'gos'
    check (seal_engine in ('gos', 'git', 'ooo')),
  current_seal_id uuid null references public.gos_moments(id) on delete set null,
  current_set_at timestamptz null,
  current_set_by uuid null references auth.users(id) on delete set null,
  git_remote_url text null,
  git_default_branch text null default 'main',
  current_git_commit text null,
  current_git_ref jsonb null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vault_sheets_project_sheet_unique unique (project_id, sheet_key)
);

create index if not exists idx_vault_sheets_project on public.vault_sheets (project_id);
create index if not exists idx_vault_sheets_canonical on public.vault_sheets (canonical_vault_id, sheet_key);
create index if not exists idx_vault_sheets_code on public.vault_sheets (project_id, sheet_kind)
  where sheet_kind = 'code';

comment on table public.vault_sheets is
  'First-class Sheet rows per vault. current_seal_id = accepted present (GOS). Code sheets use current_git_commit.';
comment on column public.vault_sheets.current_seal_id is
  'Explicit Current Seal for this sheet on main. Distinct from newest head when team returns to an older direction via Fold.';

-- 3. Optional Vault Threads (many-to-many with sheets)
create table if not exists public.vault_threads (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  canonical_vault_id text not null,
  title text not null check (char_length(trim(title)) > 0 and char_length(title) <= 200),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_vault_threads_project on public.vault_threads (project_id, created_at desc);

create table if not exists public.vault_thread_sheets (
  thread_id uuid not null references public.vault_threads(id) on delete cascade,
  sheet_id uuid not null references public.vault_sheets(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (thread_id, sheet_id)
);

create index if not exists idx_vault_thread_sheets_sheet on public.vault_thread_sheets (sheet_id);

comment on table public.vault_threads is
  'Optional line of development connecting related Sheets. Not Line / Crit Line.';
comment on table public.vault_thread_sheets is
  'Many-to-many: Sheet may participate in multiple Threads; Thread is optional.';

-- 4. GOS Seal immutability: no user delete; optional archive marker only
alter table public.gos_moments
  add column if not exists archived_at timestamptz null;

drop policy if exists "Users can delete own gos_moments" on public.gos_moments;

comment on table public.gos_moments is
  'GOS Seals: append-only geometry sheet moments. Seals are immutable; no delete policy.';

-- 5. RLS helpers reuse project membership
alter table public.vault_sheets enable row level security;
alter table public.vault_threads enable row level security;
alter table public.vault_thread_sheets enable row level security;

drop policy if exists "Vault members read vault_sheets" on public.vault_sheets;
create policy "Vault members read vault_sheets"
  on public.vault_sheets for select
  using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
    or exists (
      select 1 from public.project_collaborators c
      where c.project_id = vault_sheets.project_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "Vault writers manage vault_sheets" on public.vault_sheets;
create policy "Vault writers manage vault_sheets"
  on public.vault_sheets for all
  using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
    or exists (
      select 1 from public.project_collaborators c
      where c.project_id = vault_sheets.project_id
        and c.user_id = auth.uid()
        and c.role in ('owner', 'maintainer', 'contributor')
    )
  )
  with check (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
    or exists (
      select 1 from public.project_collaborators c
      where c.project_id = vault_sheets.project_id
        and c.user_id = auth.uid()
        and c.role in ('owner', 'maintainer', 'contributor')
    )
  );

drop policy if exists "Vault members read vault_threads" on public.vault_threads;
create policy "Vault members read vault_threads"
  on public.vault_threads for select
  using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
    or exists (
      select 1 from public.project_collaborators c
      where c.project_id = vault_threads.project_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "Vault writers manage vault_threads" on public.vault_threads;
create policy "Vault writers manage vault_threads"
  on public.vault_threads for all
  using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
    or exists (
      select 1 from public.project_collaborators c
      where c.project_id = vault_threads.project_id
        and c.user_id = auth.uid()
        and c.role in ('owner', 'maintainer', 'contributor')
    )
  )
  with check (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
    or exists (
      select 1 from public.project_collaborators c
      where c.project_id = vault_threads.project_id
        and c.user_id = auth.uid()
        and c.role in ('owner', 'maintainer', 'contributor')
    )
  );

drop policy if exists "Vault members read vault_thread_sheets" on public.vault_thread_sheets;
create policy "Vault members read vault_thread_sheets"
  on public.vault_thread_sheets for select
  using (
    exists (
      select 1 from public.vault_threads t
      join public.projects p on p.id = t.project_id
      where t.id = thread_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = t.project_id and c.user_id = auth.uid()
          )
        )
    )
  );

drop policy if exists "Vault writers manage vault_thread_sheets" on public.vault_thread_sheets;
create policy "Vault writers manage vault_thread_sheets"
  on public.vault_thread_sheets for all
  using (
    exists (
      select 1 from public.vault_threads t
      join public.projects p on p.id = t.project_id
      where t.id = thread_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = t.project_id
              and c.user_id = auth.uid()
              and c.role in ('owner', 'maintainer', 'contributor')
          )
        )
    )
  )
  with check (
    exists (
      select 1 from public.vault_threads t
      join public.projects p on p.id = t.project_id
      where t.id = thread_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = t.project_id
              and c.user_id = auth.uid()
              and c.role in ('owner', 'maintainer', 'contributor')
          )
        )
    )
  );

-- 6. Backfill vault_sheets from existing GOS main-lane tips
insert into public.vault_sheets (
  project_id,
  canonical_vault_id,
  sheet_key,
  sheet_kind,
  seal_engine,
  current_seal_id,
  current_set_at,
  current_set_by
)
select distinct on (m.vault_id, m.sheet_key)
  m.vault_id as project_id,
  coalesce(p.canonical_vault_id, v.vault_id, m.vault_id::text) as canonical_vault_id,
  m.sheet_key,
  'cad' as sheet_kind,
  'gos' as seal_engine,
  m.id as current_seal_id,
  m.created_at as current_set_at,
  m.created_by as current_set_by
from public.gos_moments m
join public.projects p on p.id = m.vault_id
left join public.ooo_vault_links v on v.esi_project_id = m.vault_id
where m.lane_key = 'main'
  and m.archived_at is null
order by m.vault_id, m.sheet_key, m.created_at desc
on conflict (project_id, sheet_key) do nothing;
