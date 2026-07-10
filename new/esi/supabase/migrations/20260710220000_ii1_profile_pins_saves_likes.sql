-- II.I profile: pins + saves for every account (free tier included)

alter table esi_profiles
  add column if not exists pinned_project_ids text[] not null default '{}';

create table if not exists esi_profile_saves (
  user_id uuid not null references auth.users (id) on delete cascade,
  target_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_id)
);

create index if not exists esi_profile_saves_user_idx
  on esi_profile_saves (user_id, created_at desc);

alter table esi_profile_saves enable row level security;

drop policy if exists esi_profile_saves_owner_all on esi_profile_saves;
create policy esi_profile_saves_owner_all on esi_profile_saves
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists esi_profile_likes (
  user_id uuid not null references auth.users (id) on delete cascade,
  target_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_id)
);

create index if not exists esi_profile_likes_user_idx
  on esi_profile_likes (user_id, created_at desc);

alter table esi_profile_likes enable row level security;

drop policy if exists esi_profile_likes_owner_all on esi_profile_likes;
create policy esi_profile_likes_owner_all on esi_profile_likes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
