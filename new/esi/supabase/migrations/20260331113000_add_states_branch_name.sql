-- Persist OOO branch label on each committed state for Chronicle/UI badges.
alter table public.states
  add column if not exists branch_name text null;

create index if not exists idx_states_project_branch_created_at
  on public.states(project_id, branch_name, created_at desc);
