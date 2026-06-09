-- User profiles + portfolio moments (public feed / private studio)

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  handle text not null,
  display_name text not null default '',
  bio text not null default '',
  tagline text not null default '',
  avatar_url text,
  studio_note text not null default '',
  default_vault_visibility text not null default 'private'
    check (default_vault_visibility in ('private', 'unlisted', 'public')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_user_profiles_handle_lower
  on public.user_profiles (lower(handle));

create index if not exists idx_user_profiles_handle
  on public.user_profiles (handle);

create table if not exists public.profile_moments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'live'
    check (kind in ('media', 'project', 'live', 'behind')),
  visibility text not null default 'public'
    check (visibility in ('public', 'private')),
  caption text not null default '',
  project_id uuid references public.projects(id) on delete set null,
  media_path text,
  media_kind text check (media_kind is null or media_kind in ('photo', 'video')),
  created_at timestamptz not null default now()
);

create index if not exists idx_profile_moments_user_created
  on public.profile_moments (user_id, created_at desc);

create index if not exists idx_profile_moments_public
  on public.profile_moments (user_id, visibility, created_at desc);

alter table public.user_profiles enable row level security;
alter table public.profile_moments enable row level security;

create policy "Users read own profile"
  on public.user_profiles for select
  using (auth.uid() = user_id);

create policy "Users insert own profile"
  on public.user_profiles for insert
  with check (auth.uid() = user_id);

create policy "Users update own profile"
  on public.user_profiles for update
  using (auth.uid() = user_id);

create policy "Users read own moments"
  on public.profile_moments for select
  using (auth.uid() = user_id);

create policy "Users insert own moments"
  on public.profile_moments for insert
  with check (auth.uid() = user_id);

create policy "Users update own moments"
  on public.profile_moments for update
  using (auth.uid() = user_id);

create policy "Users delete own moments"
  on public.profile_moments for delete
  using (auth.uid() = user_id);

drop trigger if exists set_user_profiles_updated_at on public.user_profiles;
create trigger set_user_profiles_updated_at
  before update on public.user_profiles
  for each row execute function public.set_updated_at();

insert into storage.buckets (id, name, public)
select 'moment-media', 'moment-media', false
where not exists (
  select 1 from storage.buckets where id = 'moment-media'
);

drop policy if exists "Users can read own moment media" on storage.objects;
drop policy if exists "Users can insert own moment media" on storage.objects;
drop policy if exists "Users can update own moment media" on storage.objects;
drop policy if exists "Users can delete own moment media" on storage.objects;

create policy "Users can read own moment media"
  on storage.objects for select
  using (
    bucket_id = 'moment-media'
    and split_part(name, '/', 1) = auth.uid()::text
  );

create policy "Users can insert own moment media"
  on storage.objects for insert
  with check (
    bucket_id = 'moment-media'
    and split_part(name, '/', 1) = auth.uid()::text
  );

create policy "Users can update own moment media"
  on storage.objects for update
  using (
    bucket_id = 'moment-media'
    and split_part(name, '/', 1) = auth.uid()::text
  );

create policy "Users can delete own moment media"
  on storage.objects for delete
  using (
    bucket_id = 'moment-media'
    and split_part(name, '/', 1) = auth.uid()::text
  );
