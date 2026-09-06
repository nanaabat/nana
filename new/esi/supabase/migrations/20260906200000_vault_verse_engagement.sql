-- Vault Verse engagement: worlds, share/trace counters, trace comments.
-- Love remains project_stars / star_count.

alter table public.projects
  add column if not exists vault_world text,
  add column if not exists share_count integer not null default 0,
  add column if not exists trace_count integer not null default 0;

comment on column public.projects.vault_world is
  'Vaultverse world: entertainment | fashion | industrial | engineering.';
comment on column public.projects.share_count is
  'Public share taps for Vaultverse / Verse ranking.';
comment on column public.projects.trace_count is
  'Trace comments left on this vault (moments / sheets / face).';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'projects_vault_world_check'
  ) then
    alter table public.projects
      add constraint projects_vault_world_check
      check (
        vault_world is null
        or vault_world in ('entertainment', 'fashion', 'industrial', 'engineering')
      );
  end if;
end $$;

create index if not exists idx_projects_vault_world
  on public.projects (vault_world)
  where visibility = 'public' and vault_world is not null;

create index if not exists idx_projects_public_engagement
  on public.projects (visibility, star_count desc, fork_count desc, trace_count desc, share_count desc)
  where visibility = 'public';

create table if not exists public.project_vault_traces (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  -- Optional future overlay payload (paths / pins on the still).
  overlay jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint project_vault_traces_body_len check (char_length(body) between 1 and 2000)
);

create index if not exists idx_project_vault_traces_project_created
  on public.project_vault_traces (project_id, created_at desc);

create index if not exists idx_project_vault_traces_user
  on public.project_vault_traces (user_id);

alter table public.project_vault_traces enable row level security;

drop policy if exists "project_vault_traces_select_public" on public.project_vault_traces;
create policy "project_vault_traces_select_public"
  on public.project_vault_traces for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.visibility in ('public', 'unlisted')
          or p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid()
          )
        )
    )
  );

drop policy if exists "project_vault_traces_insert_own" on public.project_vault_traces;
create policy "project_vault_traces_insert_own"
  on public.project_vault_traces for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.visibility in ('public', 'unlisted')
          or p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid()
          )
        )
    )
  );

drop policy if exists "project_vault_traces_delete_own" on public.project_vault_traces;
create policy "project_vault_traces_delete_own"
  on public.project_vault_traces for delete
  using (auth.uid() = user_id);

create or replace function public.bump_project_trace_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.projects set trace_count = trace_count + 1 where id = new.project_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.projects set trace_count = greatest(0, trace_count - 1) where id = old.project_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_project_vault_traces_bump on public.project_vault_traces;
create trigger trg_project_vault_traces_bump
  after insert or delete on public.project_vault_traces
  for each row execute function public.bump_project_trace_count();

create or replace function public.increment_project_share_count(pid uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  next_count integer;
begin
  update public.projects
  set share_count = share_count + 1
  where id = pid and visibility in ('public', 'unlisted')
  returning share_count into next_count;
  return coalesce(next_count, 0);
end;
$$;

grant execute on function public.increment_project_share_count(uuid) to anon, authenticated;
