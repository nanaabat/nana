-- Collaborators can SELECT private projects they belong to (Shared with me).
-- Uses existing security-definer helper so project_collaborators RLS does not recurse.
-- Also: collaborators read ooo_vault_links; maintainers manage vault invites (APIs still prefer service role).

drop policy if exists "projects_select_collaborators" on public.projects;
create policy "projects_select_collaborators"
  on public.projects for select
  using (public.user_can_access_project_ooo(id));

-- Owners already have "Users can read own projects"; public/unlisted keep projects_select_public_unlisted.
-- user_can_access_project_ooo covers owner OR collaborator, so overlap with owner policy is fine.

drop policy if exists "Collaborators read vault links for member projects" on public.ooo_vault_links;
create policy "Collaborators read vault links for member projects"
  on public.ooo_vault_links for select
  using (public.user_can_access_project_ooo(esi_project_id));

-- Maintainers (and owners via helper) can manage pending invites when not using service role.
drop policy if exists "Vault owners manage collaborator invites" on public.vault_collaborator_invites;
drop policy if exists "Vault managers manage collaborator invites" on public.vault_collaborator_invites;

create or replace function public.user_can_manage_project_collaborators(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.projects p
    where p.id = p_project_id and p.owner_id = auth.uid()
  )
  or exists (
    select 1 from public.project_collaborators c
    where c.project_id = p_project_id
      and c.user_id = auth.uid()
      and c.role = 'maintainer'
  );
$$;

revoke all on function public.user_can_manage_project_collaborators(uuid) from public;
grant execute on function public.user_can_manage_project_collaborators(uuid) to authenticated;
grant execute on function public.user_can_manage_project_collaborators(uuid) to service_role;

create policy "Vault managers manage collaborator invites"
  on public.vault_collaborator_invites for all
  using (public.user_can_manage_project_collaborators(project_id))
  with check (public.user_can_manage_project_collaborators(project_id));

-- Any vault member can read the collaborator roster (not only their own row).
drop policy if exists "Users can read project collaborators with access" on public.project_collaborators;
create policy "Users can read project collaborators with access"
  on public.project_collaborators for select
  using (public.user_can_access_project_ooo(project_id));

-- Owners + maintainers manage roster; members may delete their own row (leave).
drop policy if exists "Owners can manage collaborators" on public.project_collaborators;
drop policy if exists "Managers can manage collaborators" on public.project_collaborators;
create policy "Managers can manage collaborators"
  on public.project_collaborators for all
  using (public.user_can_manage_project_collaborators(project_id))
  with check (public.user_can_manage_project_collaborators(project_id));

drop policy if exists "Collaborators can leave vault" on public.project_collaborators;
create policy "Collaborators can leave vault"
  on public.project_collaborators for delete
  using (user_id = auth.uid());
