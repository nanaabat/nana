-- Mist Phase 4: collaborators can read vault links + moments (same vault_id).
-- Uses existing user_can_access_project_ooo() to avoid project_collaborators RLS recursion.

drop policy if exists "Owners read own vault links" on public.ooo_vault_links;
drop policy if exists "Members read vault links" on public.ooo_vault_links;
create policy "Members read vault links"
  on public.ooo_vault_links for select
  using (
    auth.uid() = owner_id
    or public.user_can_access_project_ooo(esi_project_id)
  );

drop policy if exists "Read lanes for owned vaults" on public.ooo_timeline_lanes;
drop policy if exists "Read lanes for member vaults" on public.ooo_timeline_lanes;
create policy "Read lanes for member vaults"
  on public.ooo_timeline_lanes for select
  using (
    exists (
      select 1 from public.ooo_vault_links v
      where v.vault_id = ooo_timeline_lanes.vault_id
        and (
          v.owner_id = auth.uid()
          or public.user_can_access_project_ooo(v.esi_project_id)
        )
    )
  );

drop policy if exists "Read moments for linked vaults" on public.ooo_moments;
drop policy if exists "Read moments for member vaults" on public.ooo_moments;
create policy "Read moments for member vaults"
  on public.ooo_moments for select
  using (
    exists (
      select 1 from public.ooo_vault_links v
      where v.vault_id = ooo_moments.vault_id
        and (
          v.owner_id = auth.uid()
          or public.user_can_access_project_ooo(v.esi_project_id)
        )
    )
  );

drop policy if exists "Insert moments for linked vaults" on public.ooo_moments;
drop policy if exists "Insert moments for member vaults" on public.ooo_moments;
create policy "Insert moments for member vaults"
  on public.ooo_moments for insert
  with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.ooo_vault_links v
      where v.vault_id = ooo_moments.vault_id
        and (
          v.owner_id = auth.uid()
          or public.user_can_access_project_ooo(v.esi_project_id)
        )
    )
  );
