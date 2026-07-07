-- Allow collaborators to read project_settings (owners still write).
-- Add user_preferences for desktop / account UI (General settings sync).

drop policy if exists "Owners can read project settings" on public.project_settings;
drop policy if exists "Owners can manage project settings" on public.project_settings;

create policy "Project members can read project settings"
  on public.project_settings for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_settings.project_id
        and p.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.project_collaborators c
      where c.project_id = project_settings.project_id
        and c.user_id = auth.uid()
    )
  );

create policy "Owners can insert project settings"
  on public.project_settings for insert
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  );

create policy "Owners can update project settings"
  on public.project_settings for update
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  );

create policy "Owners can delete project settings"
  on public.project_settings for delete
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  );

-- Per-user JSON for desktop General settings (telemetry tier, toggles).

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists set_user_preferences_updated_at on public.user_preferences;
create trigger set_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

alter table public.user_preferences enable row level security;

drop policy if exists "Users read own preferences" on public.user_preferences;
create policy "Users read own preferences"
  on public.user_preferences for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own preferences" on public.user_preferences;
create policy "Users insert own preferences"
  on public.user_preferences for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own preferences" on public.user_preferences;
create policy "Users update own preferences"
  on public.user_preferences for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own preferences" on public.user_preferences;
create policy "Users delete own preferences"
  on public.user_preferences for delete
  using (auth.uid() = user_id);
