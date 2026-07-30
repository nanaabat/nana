-- Structured multi-stamp process chain for II.I moments.
-- Horizontal stamps + vertical BTS options (see docs/social-creative-architecture.md).

create table if not exists esi_moment_process_stamps (
  id uuid primary key default gen_random_uuid(),
  moment_id uuid not null references esi_profile_moments (id) on delete cascade,
  sort_order int not null default 0,
  label text not null default 'STEP',
  face_media_url text,
  face_media_kind text
    check (face_media_kind is null or face_media_kind in ('photo', 'video', 'image')),
  created_at timestamptz not null default now(),
  constraint esi_moment_process_stamps_label_len check (char_length(label) > 0 and char_length(label) <= 64),
  constraint esi_moment_process_stamps_order_nonneg check (sort_order >= 0)
);

create unique index if not exists esi_moment_process_stamps_moment_order_uidx
  on esi_moment_process_stamps (moment_id, sort_order);

create index if not exists esi_moment_process_stamps_moment_idx
  on esi_moment_process_stamps (moment_id, sort_order asc);

create table if not exists esi_moment_process_options (
  id uuid primary key default gen_random_uuid(),
  stamp_id uuid not null references esi_moment_process_stamps (id) on delete cascade,
  sort_order int not null default 0,
  label text not null default 'BTS',
  media_url text not null,
  media_kind text
    check (media_kind is null or media_kind in ('photo', 'video', 'image')),
  created_at timestamptz not null default now(),
  constraint esi_moment_process_options_label_len check (char_length(label) > 0 and char_length(label) <= 64),
  constraint esi_moment_process_options_order_nonneg check (sort_order >= 0),
  constraint esi_moment_process_options_media_len check (char_length(media_url) > 0)
);

create unique index if not exists esi_moment_process_options_stamp_order_uidx
  on esi_moment_process_options (stamp_id, sort_order);

create index if not exists esi_moment_process_options_stamp_idx
  on esi_moment_process_options (stamp_id, sort_order asc);

alter table esi_moment_process_stamps enable row level security;
alter table esi_moment_process_options enable row level security;

-- Owner can manage stamps for their moments.
drop policy if exists esi_moment_process_stamps_owner_all on esi_moment_process_stamps;
create policy esi_moment_process_stamps_owner_all on esi_moment_process_stamps
  for all using (
    exists (
      select 1 from esi_profile_moments m
      where m.id = moment_id and m.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from esi_profile_moments m
      where m.id = moment_id and m.user_id = auth.uid()
    )
  );

-- Public read when parent moment is public and author is onboarded.
drop policy if exists esi_moment_process_stamps_public_read on esi_moment_process_stamps;
create policy esi_moment_process_stamps_public_read on esi_moment_process_stamps
  for select using (
    exists (
      select 1 from esi_profile_moments m
      join esi_profiles p on p.user_id = m.user_id
      where m.id = moment_id
        and m.visibility = 'public'
        and p.onboarding_complete = true
    )
  );

drop policy if exists esi_moment_process_options_owner_all on esi_moment_process_options;
create policy esi_moment_process_options_owner_all on esi_moment_process_options
  for all using (
    exists (
      select 1
      from esi_moment_process_stamps s
      join esi_profile_moments m on m.id = s.moment_id
      where s.id = stamp_id and m.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from esi_moment_process_stamps s
      join esi_profile_moments m on m.id = s.moment_id
      where s.id = stamp_id and m.user_id = auth.uid()
    )
  );

drop policy if exists esi_moment_process_options_public_read on esi_moment_process_options;
create policy esi_moment_process_options_public_read on esi_moment_process_options
  for select using (
    exists (
      select 1
      from esi_moment_process_stamps s
      join esi_profile_moments m on m.id = s.moment_id
      join esi_profiles p on p.user_id = m.user_id
      where s.id = stamp_id
        and m.visibility = 'public'
        and p.onboarding_complete = true
    )
  );

comment on table esi_moment_process_stamps is
  'Horizontal process timeline stamps for an II.I moment.';
comment on table esi_moment_process_options is
  'Vertical BTS / variant options at a process stamp.';
