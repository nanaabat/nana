-- Vault collab activity: added to vault, Pinup opened, critique, folded.

create table if not exists esi_vault_activity (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects (id) on delete cascade,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  actor_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('member_added', 'pinup_opened', 'critique_left', 'pinup_folded')),
  pinup_id uuid,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists esi_vault_activity_recipient_idx
  on esi_vault_activity (recipient_id, created_at desc);

create index if not exists esi_vault_activity_project_idx
  on esi_vault_activity (project_id, created_at desc);

alter table esi_vault_activity enable row level security;

drop policy if exists esi_vault_activity_select_recipient on esi_vault_activity;
create policy esi_vault_activity_select_recipient on esi_vault_activity
  for select using (auth.uid() = recipient_id);

drop policy if exists esi_vault_activity_update_recipient on esi_vault_activity;
create policy esi_vault_activity_update_recipient on esi_vault_activity
  for update using (auth.uid() = recipient_id)
  with check (auth.uid() = recipient_id);

comment on table esi_vault_activity is
  'In-app vault collab alerts: member added, Pinup opened, critique left, Pinup folded.';
