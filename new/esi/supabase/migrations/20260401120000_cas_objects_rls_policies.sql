-- CAS objects: owner-scoped RLS (commits insert via authenticated user = owner_user_id).
-- Without policies, inserts fail with "new row violates row-level security policy for table cas_objects".

alter table public.cas_objects enable row level security;

drop policy if exists "Users can read own cas_objects" on public.cas_objects;
drop policy if exists "Users can insert own cas_objects" on public.cas_objects;
drop policy if exists "Users can update own cas_objects" on public.cas_objects;
drop policy if exists "Users can delete own cas_objects" on public.cas_objects;

create policy "Users can read own cas_objects"
  on public.cas_objects for select
  using (owner_user_id = auth.uid());

create policy "Users can insert own cas_objects"
  on public.cas_objects for insert
  with check (owner_user_id = auth.uid());

create policy "Users can update own cas_objects"
  on public.cas_objects for update
  using (owner_user_id = auth.uid())
  with check (owner_user_id = auth.uid());

create policy "Users can delete own cas_objects"
  on public.cas_objects for delete
  using (owner_user_id = auth.uid());
