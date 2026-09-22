-- Mnem burns: Memory Engine Units recorded when work hits OOO (Land / Orwrd / branch).
-- Not Seal counts. Pool storage stays separate.
-- Use public.* explicitly (RDS search_path can prefer auth).

create table if not exists public.esi_mnem_burns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  channel text not null check (channel in ('echo', 'orwd')),
  kind text not null check (kind in ('materialize', 'suggest', 'branch')),
  mnems integer not null default 1 check (mnems > 0 and mnems <= 100000),
  source_event text,
  props jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists esi_mnem_burns_user_created_idx
  on public.esi_mnem_burns (user_id, created_at desc);

create index if not exists esi_mnem_burns_user_channel_created_idx
  on public.esi_mnem_burns (user_id, channel, created_at desc);

create index if not exists esi_mnem_burns_user_day_idx
  on public.esi_mnem_burns (user_id, ((created_at at time zone 'utc')::date));

alter table public.esi_mnem_burns enable row level security;

drop policy if exists esi_mnem_burns_select_own on public.esi_mnem_burns;
create policy esi_mnem_burns_select_own on public.esi_mnem_burns
  for select using (auth.uid() = user_id);

drop policy if exists esi_mnem_burns_insert_own on public.esi_mnem_burns;
create policy esi_mnem_burns_insert_own on public.esi_mnem_burns
  for insert with check (auth.uid() = user_id);

comment on table public.esi_mnem_burns is
  'Billable Memory Engine Units (Mnems). Echo materialize, Orwrd suggest/branch. No mesh bytes.';
