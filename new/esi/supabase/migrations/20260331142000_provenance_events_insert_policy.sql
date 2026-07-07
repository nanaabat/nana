-- Enable authenticated owners to write provenance audit records.

drop policy if exists "Users can insert own provenance events" on public.provenance_events;
create policy "Users can insert own provenance events"
  on public.provenance_events for insert
  with check (
    actor_user_id = auth.uid()
    and (
      project_id is not null
      and exists (
        select 1
        from public.projects p
        where p.id = project_id
          and p.owner_id = auth.uid()
      )
    )
  );

