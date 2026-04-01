-- OOO Event Schema v1: event backbone for time-machine replay.

create table if not exists public.ooo_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  state_id uuid null references public.states(id) on delete set null,
  parent_event_id uuid null references public.ooo_events(id) on delete set null,
  event_kind text not null check (
    event_kind in (
      'intent',
      'action',
      'artifact',
      'review',
      'decision',
      'merge',
      'replay_marker',
      'agent_task'
    )
  ),
  event_name text not null,
  lane_key text null check (lane_key is null or lane_key in ('model','drawings','presentation','other')),
  branch_name text null,
  source_tool text null,
  source_tool_version text null,
  adapter_version text null,
  actor_user_id uuid null references auth.users(id) on delete set null,
  actor_type text not null default 'human' check (actor_type in ('human','system','agent')),
  intent text null,
  payload jsonb not null default '{}'::jsonb,
  happened_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_ooo_events_project_happened on public.ooo_events(project_id, happened_at desc);
create index if not exists idx_ooo_events_state_happened on public.ooo_events(state_id, happened_at desc);
create index if not exists idx_ooo_events_kind_happened on public.ooo_events(project_id, event_kind, happened_at desc);
create index if not exists idx_ooo_events_name_happened on public.ooo_events(project_id, event_name, happened_at desc);

alter table public.ooo_events enable row level security;

drop policy if exists "Users can read own ooo events" on public.ooo_events;
create policy "Users can read own ooo events"
  on public.ooo_events for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid()
          )
        )
    )
  );

drop policy if exists "Users with project access can insert ooo events" on public.ooo_events;
create policy "Users with project access can insert ooo events"
  on public.ooo_events for insert
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id
              and c.user_id = auth.uid()
              and c.role in ('maintainer','reviewer','contributor')
          )
        )
    )
  );

