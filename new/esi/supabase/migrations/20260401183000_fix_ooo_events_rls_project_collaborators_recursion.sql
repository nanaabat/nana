-- ooo_events INSERT/SELECT policies referenced project_collaborators directly. Evaluating
-- project_collaborators RLS from inside another table's policy can trigger
-- "infinite recursion detected in policy for relation project_collaborators".
-- Helpers run as SECURITY DEFINER (migration role bypasses RLS) so membership checks do not recurse.

create or replace function public.user_can_access_project_ooo(p_project_id uuid)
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
    where c.project_id = p_project_id and c.user_id = auth.uid()
  );
$$;

create or replace function public.user_can_insert_ooo_event(p_project_id uuid)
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
      and c.role in ('maintainer', 'reviewer', 'contributor')
  );
$$;

revoke all on function public.user_can_access_project_ooo(uuid) from public;
revoke all on function public.user_can_insert_ooo_event(uuid) from public;
grant execute on function public.user_can_access_project_ooo(uuid) to authenticated;
grant execute on function public.user_can_insert_ooo_event(uuid) to authenticated;
grant execute on function public.user_can_access_project_ooo(uuid) to service_role;
grant execute on function public.user_can_insert_ooo_event(uuid) to service_role;

-- Non-recursive read: owner sees all collaborator rows on their projects; users see their own row.
drop policy if exists "Users can read project collaborators with access" on public.project_collaborators;
create policy "Users can read project collaborators with access"
  on public.project_collaborators for select
  using (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
    or user_id = auth.uid()
  );

drop policy if exists "Users can read own ooo events" on public.ooo_events;
create policy "Users can read own ooo events"
  on public.ooo_events for select
  using (public.user_can_access_project_ooo(project_id));

drop policy if exists "Users with project access can insert ooo events" on public.ooo_events;
create policy "Users with project access can insert ooo events"
  on public.ooo_events for insert
  with check (public.user_can_insert_ooo_event(project_id));
