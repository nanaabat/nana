-- Per-user vault notification watch level (GitHub-style) + optional custom event keys

create table if not exists public.project_watch_subscriptions (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  level text not null default 'participating'
    check (level in ('participating', 'all', 'ignore', 'custom')),
  custom_events jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create index if not exists idx_project_watch_user_id on public.project_watch_subscriptions(user_id);

alter table public.project_watch_subscriptions enable row level security;

create policy "project_watch_select_own"
  on public.project_watch_subscriptions for select
  using (auth.uid() = user_id);

create policy "project_watch_insert_if_project_accessible"
  on public.project_watch_subscriptions for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id
      and (
        p.owner_id = auth.uid()
        or p.visibility in ('public', 'unlisted')
      )
    )
  );

create policy "project_watch_update_own"
  on public.project_watch_subscriptions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "project_watch_delete_own"
  on public.project_watch_subscriptions for delete
  using (auth.uid() = user_id);

drop trigger if exists set_project_watch_updated_at on public.project_watch_subscriptions;
create trigger set_project_watch_updated_at
  before update on public.project_watch_subscriptions
  for each row execute function public.set_updated_at();
