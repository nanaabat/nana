-- Public profiles + portfolio moments (Free tier).

create table if not exists esi_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  handle text not null,
  display_name text not null default '',
  bio text not null default '',
  tagline text not null default '',
  avatar_url text,
  studio_note text not null default '',
  default_vault_visibility text not null default 'private'
    check (default_vault_visibility in ('private', 'unlisted', 'public')),
  onboarding_complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists esi_profiles_handle_unique on esi_profiles (lower(handle));

create index if not exists esi_profiles_explore_idx
  on esi_profiles (onboarding_complete, updated_at desc)
  where onboarding_complete = true;

create table if not exists esi_profile_moments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null default 'media'
    check (kind in ('media', 'project', 'live', 'behind')),
  visibility text not null default 'public'
    check (visibility in ('public', 'private')),
  caption text not null default '',
  project_id uuid references projects (id) on delete set null,
  media_url text,
  media_kind text check (media_kind is null or media_kind in ('photo', 'video')),
  created_at timestamptz not null default now()
);

create index if not exists esi_profile_moments_user_idx
  on esi_profile_moments (user_id, created_at desc);

alter table esi_profiles enable row level security;
alter table esi_profile_moments enable row level security;

create policy esi_profiles_owner_all on esi_profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy esi_profiles_public_read on esi_profiles
  for select using (onboarding_complete = true);

create policy esi_profile_moments_owner_all on esi_profile_moments
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy esi_profile_moments_public_read on esi_profile_moments
  for select using (
    visibility = 'public'
    and exists (
      select 1 from esi_profiles p
      where p.user_id = esi_profile_moments.user_id
        and p.onboarding_complete = true
    )
  );
