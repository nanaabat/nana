-- Fix RLS recursion on project_collaborators:
-- previous select policy queried project_collaborators inside its own USING clause.

alter table public.project_collaborators enable row level security;

drop policy if exists "Users can read project collaborators with access" on public.project_collaborators;
create policy "Users can read project collaborators with access"
  on public.project_collaborators for select
  using (
    -- project owners can read collaborator rows
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and p.owner_id = auth.uid()
    )
    -- collaborators can always read their own collaborator membership row
    or user_id = auth.uid()
  );

