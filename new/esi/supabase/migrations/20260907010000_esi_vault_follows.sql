-- Vault follow graph (person → vault). Separate from II.I / Line esi_social_edges.
-- II.I profile followers/following use esi_social_edges only.
-- Vault surfaces use esi_vault_follows for vault follower / following counts.

create table if not exists public.esi_vault_follows (
  project_id uuid not null references public.projects (id) on delete cascade,
  follower_user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (project_id, follower_user_id)
);

create index if not exists esi_vault_follows_follower_idx
  on public.esi_vault_follows (follower_user_id, created_at desc);

create index if not exists esi_vault_follows_project_idx
  on public.esi_vault_follows (project_id, created_at desc);

alter table public.esi_vault_follows enable row level security;

drop policy if exists esi_vault_follows_select_public on public.esi_vault_follows;
create policy esi_vault_follows_select_public on public.esi_vault_follows
  for select using (true);

drop policy if exists esi_vault_follows_insert_own on public.esi_vault_follows;
create policy esi_vault_follows_insert_own on public.esi_vault_follows
  for insert with check (auth.uid() = follower_user_id);

drop policy if exists esi_vault_follows_delete_own on public.esi_vault_follows;
create policy esi_vault_follows_delete_own on public.esi_vault_follows
  for delete using (auth.uid() = follower_user_id);

comment on table public.esi_vault_follows is
  'Vault-only follow graph (user follows a project). Not the II.I/Line person graph in esi_social_edges.';

grant select, insert, delete on public.esi_vault_follows to authenticated;
grant select on public.esi_vault_follows to anon;
