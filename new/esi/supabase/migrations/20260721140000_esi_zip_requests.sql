-- Echo Zip: propose rejoin of a forked vault (child) back into its parent.
-- OOO Core keeps zips.json per vault; ESI mirrors for Time Machine + permissions.

create table if not exists public.esi_zip_requests (
  id uuid primary key default gen_random_uuid(),
  child_project_id uuid not null references public.projects(id) on delete cascade,
  parent_project_id uuid not null references public.projects(id) on delete cascade,
  proposed_by uuid not null references auth.users(id) on delete cascade,
  status text not null default 'open'
    check (status in ('open', 'accepted', 'declined', 'conflicted')),
  title text,
  note text,
  child_vault_id text,
  parent_vault_id text,
  core_zip_id text,
  child_head_record_id text,
  parent_base_record_id text,
  result_tip_state_id uuid,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null,
  constraint esi_zip_requests_child_parent_diff check (child_project_id <> parent_project_id)
);

create index if not exists idx_esi_zip_requests_parent_status
  on public.esi_zip_requests (parent_project_id, status, created_at desc);

create index if not exists idx_esi_zip_requests_child
  on public.esi_zip_requests (child_project_id, status);

alter table public.esi_zip_requests enable row level security;

drop policy if exists esi_zip_requests_select on public.esi_zip_requests;
create policy esi_zip_requests_select on public.esi_zip_requests
  for select using (
    auth.uid() = proposed_by
    or auth.uid() in (
      select owner_id from public.projects p
      where p.id = esi_zip_requests.parent_project_id
         or p.id = esi_zip_requests.child_project_id
    )
    or exists (
      select 1 from public.project_collaborators c
      where c.user_id = auth.uid()
        and c.project_id in (esi_zip_requests.parent_project_id, esi_zip_requests.child_project_id)
    )
  );

drop policy if exists esi_zip_requests_insert on public.esi_zip_requests;
create policy esi_zip_requests_insert on public.esi_zip_requests
  for insert with check (auth.uid() = proposed_by);

drop policy if exists esi_zip_requests_update on public.esi_zip_requests;
create policy esi_zip_requests_update on public.esi_zip_requests
  for update using (
    auth.uid() in (
      select owner_id from public.projects p where p.id = esi_zip_requests.parent_project_id
    )
    or auth.uid() = proposed_by
  );
