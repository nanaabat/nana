-- Stars, public page visits, forks (GitHub-style engagement)

alter table public.projects
  add column if not exists fork_parent_id uuid references public.projects(id) on delete set null,
  add column if not exists star_count integer not null default 0,
  add column if not exists public_page_visits integer not null default 0,
  add column if not exists fork_count integer not null default 0;

create index if not exists idx_projects_fork_parent_id on public.projects(fork_parent_id);

create table if not exists public.project_stars (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create index if not exists idx_project_stars_user_id on public.project_stars(user_id);

alter table public.project_stars enable row level security;

-- Star: user rows; owners see stars on their vaults
create policy "project_stars_select_own"
  on public.project_stars for select
  using (auth.uid() = user_id);

create policy "project_stars_select_owner_projects"
  on public.project_stars for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  );

create policy "project_stars_insert_if_allowed"
  on public.project_stars for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id
      and (
        p.owner_id = auth.uid()
        or p.visibility in ('public', 'unlisted')
      )
    )
  );

create policy "project_stars_delete_own"
  on public.project_stars for delete
  using (auth.uid() = user_id);

-- Read public/unlisted project rows (metadata) for stars, forks, discovery
create policy "projects_select_public_unlisted"
  on public.projects for select
  using (
    visibility in ('public', 'unlisted')
    and auth.uid() is not null
  );

create or replace function public.bump_project_star_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.projects set star_count = star_count + 1 where id = new.project_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.projects set star_count = greatest(0, star_count - 1) where id = old.project_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_project_stars_bump on public.project_stars;
create trigger trg_project_stars_bump
  after insert or delete on public.project_stars
  for each row execute function public.bump_project_star_count();

create or replace function public.bump_project_fork_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' and new.fork_parent_id is not null then
    update public.projects set fork_count = fork_count + 1 where id = new.fork_parent_id;
  elsif tg_op = 'DELETE' and old.fork_parent_id is not null then
    update public.projects set fork_count = greatest(0, fork_count - 1) where id = old.fork_parent_id;
  elsif tg_op = 'UPDATE' then
    if old.fork_parent_id is distinct from new.fork_parent_id then
      if old.fork_parent_id is not null then
        update public.projects set fork_count = greatest(0, fork_count - 1) where id = old.fork_parent_id;
      end if;
      if new.fork_parent_id is not null then
        update public.projects set fork_count = fork_count + 1 where id = new.fork_parent_id;
      end if;
    end if;
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_projects_fork_count on public.projects;
create trigger trg_projects_fork_count
  after insert or delete or update of fork_parent_id on public.projects
  for each row execute function public.bump_project_fork_count();

-- Anonymous / cookie-less visit counter for public vault pages
create or replace function public.increment_project_public_views(pid uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.projects
  set public_page_visits = public_page_visits + 1
  where id = pid and visibility in ('public', 'unlisted');
end;
$$;

grant execute on function public.increment_project_public_views(uuid) to anon, authenticated;
