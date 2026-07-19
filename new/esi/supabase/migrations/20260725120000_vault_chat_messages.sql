-- Vault-scoped team chat for owners + collaborators (Desk titlebar Team chat).
-- Separate from owner-only project_messages and admin esi_team_chat_*.

create table if not exists public.vault_chat_messages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_display_name text not null default '',
  body text not null,
  created_at timestamptz not null default now(),
  constraint vault_chat_messages_body_len check (
    char_length(body) > 0 and char_length(body) <= 4000
  )
);

create index if not exists vault_chat_messages_project_created_idx
  on public.vault_chat_messages (project_id, created_at desc);

alter table public.vault_chat_messages enable row level security;

drop policy if exists "Vault members can read vault_chat_messages" on public.vault_chat_messages;
create policy "Vault members can read vault_chat_messages"
  on public.vault_chat_messages for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.project_collaborators c
      where c.project_id = project_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "Vault members can insert vault_chat_messages" on public.vault_chat_messages;
create policy "Vault members can insert vault_chat_messages"
  on public.vault_chat_messages for insert
  with check (
    author_id = auth.uid()
    and (
      exists (
        select 1 from public.projects p
        where p.id = project_id and p.owner_id = auth.uid()
      )
      or exists (
        select 1 from public.project_collaborators c
        where c.project_id = project_id and c.user_id = auth.uid()
      )
    )
  );

comment on table public.vault_chat_messages is
  'Team collaboration chat scoped to a vault. Members = owner or project_collaborators.';
