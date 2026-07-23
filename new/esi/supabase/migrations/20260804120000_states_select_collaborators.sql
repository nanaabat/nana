-- LAW: shared vault members can read Chronicle states / state_files (Download + Open).
-- API already uses getStateByIdForMember (service-role fallback); this aligns RLS.

drop policy if exists "Collaborators can read member states" on public.states;
create policy "Collaborators can read member states"
  on public.states for select
  using (public.user_can_access_project_ooo(project_id));

drop policy if exists "Collaborators can read member state files" on public.state_files;
create policy "Collaborators can read member state files"
  on public.state_files for select
  using (
    exists (
      select 1
      from public.states s
      where s.id = state_id
        and public.user_can_access_project_ooo(s.project_id)
    )
  );
