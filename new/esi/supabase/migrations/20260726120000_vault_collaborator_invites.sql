-- Pending vault collaborator invites (email when invitee has no account yet).
-- Accepted users land in project_collaborators; token is stored hashed.

create table if not exists public.vault_collaborator_invites (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  email text not null,
  role text not null check (role in ('maintainer', 'reviewer', 'contributor', 'viewer')),
  token_hash text not null unique,
  invited_by uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'revoked', 'expired')),
  accepted_by uuid null references auth.users(id) on delete set null,
  accepted_at timestamptz null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vault_collaborator_invites_email_len check (
    char_length(email) >= 3 and char_length(email) <= 320
  )
);

create unique index if not exists vault_collaborator_invites_pending_project_email_uidx
  on public.vault_collaborator_invites (project_id, lower(email))
  where status = 'pending';

create index if not exists vault_collaborator_invites_project_status_idx
  on public.vault_collaborator_invites (project_id, status, created_at desc);

alter table public.vault_collaborator_invites enable row level security;

-- Owners manage pending invites for their vaults (service role used by APIs too).
drop policy if exists "Vault owners manage collaborator invites" on public.vault_collaborator_invites;
create policy "Vault owners manage collaborator invites"
  on public.vault_collaborator_invites for all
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

comment on table public.vault_collaborator_invites is
  'Email invites to a vault when the invitee does not yet have an Esi account. Accept upserts project_collaborators.';
