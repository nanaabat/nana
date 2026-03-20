create table if not exists public.project_messages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_display_name text not null default '',
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists project_messages_project_id_created_at_idx
  on public.project_messages(project_id, created_at desc);

alter table public.project_messages enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'project_messages'
      and policyname = 'project_messages_select_own'
  ) then
    create policy project_messages_select_own
      on public.project_messages
      for select
      using (auth.uid() = owner_id);
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'project_messages'
      and policyname = 'project_messages_insert_own'
  ) then
    create policy project_messages_insert_own
      on public.project_messages
      for insert
      with check (auth.uid() = owner_id and auth.uid() = author_id);
  end if;
end $$;
