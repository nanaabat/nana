-- Geometry intelligence for Doud. A future model reads counts, command names,
-- hosts, and a short command sequence per user, team, and company.
-- Not weights. Not an LLM. Built only from doud_campus_geometry_builds.
-- Mesh, hashes, line text, and emails stay out.
-- Does not set ooo_memory_events.training and does not enable chronicle ingest.

create table if not exists public.doud_geometry_intelligence (
  scope text not null,
  scope_id uuid not null,
  builds integer not null,
  builds_2d integer not null,
  builds_3d integer not null,
  builds_unknown integer not null,
  commands jsonb not null,
  hosts jsonb not null,
  sequence jsonb not null,
  updated_at timestamptz not null default now(),
  constraint doud_geometry_intelligence_pkey primary key (scope, scope_id),
  constraint doud_geometry_intelligence_scope_check
    check (scope in ('user', 'team', 'company')),
  constraint doud_geometry_intelligence_builds_nonneg
    check (builds >= 0 and builds_2d >= 0 and builds_3d >= 0 and builds_unknown >= 0),
  constraint doud_geometry_intelligence_dimension_sum
    check (builds = builds_2d + builds_3d + builds_unknown),
  constraint doud_geometry_intelligence_commands_array
    check (jsonb_typeof(commands) = 'array' and jsonb_array_length(commands) <= 24),
  constraint doud_geometry_intelligence_hosts_array
    check (jsonb_typeof(hosts) = 'array' and jsonb_array_length(hosts) <= 16),
  constraint doud_geometry_intelligence_sequence_array
    check (jsonb_typeof(sequence) = 'array' and jsonb_array_length(sequence) <= 12)
);

comment on table public.doud_geometry_intelligence is
  'Per user, team, and company geometry intelligence. Counts and short command names from the geometry index. Not model weights.';

comment on column public.doud_geometry_intelligence.scope is
  'user, team, or company. Company scope_id is enterprise_id. Team scope_id is team_id. User scope_id is user_id.';

comment on column public.doud_geometry_intelligence.commands is
  'Top commands as [{name, count}], cap 24. Names already stored on the index.';

comment on column public.doud_geometry_intelligence.hosts is
  'Hosts as [{name, count}], cap 16.';

comment on column public.doud_geometry_intelligence.sequence is
  'Last 12 distinct commands in captured_at order. Empty when every kept command shares one timestamp.';

alter table public.doud_geometry_intelligence enable row level security;

grant select, insert, update, delete on table public.doud_geometry_intelligence to service_role;

drop policy if exists doud_geometry_intelligence_service_all on public.doud_geometry_intelligence;
create policy doud_geometry_intelligence_service_all
  on public.doud_geometry_intelligence
  for all
  to service_role
  using (true)
  with check (true);

-- Same filter as geometryLabel in lib/doud-campus/geometry-intelligence.ts.
create or replace function public.doud_geometry_label(raw text, max_len integer)
returns text
language sql
immutable
as $$
  select case
    when raw is null then null
    when btrim(raw) ~* '^(e2e:v1:|enc:v1:)' then null
    when position('@' in raw) > 0 then null
    when char_length(btrim(raw)) between 1 and max_len then btrim(raw)
    else null
  end
$$;

create or replace function public.rebuild_doud_geometry_scope(p_scope text, p_scope_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_builds integer;
  v_2d integer;
  v_3d integer;
  v_unknown integer;
  v_commands jsonb;
  v_hosts jsonb;
  v_sequence jsonb;
begin
  if p_scope_id is null or p_scope not in ('user', 'team', 'company') then
    return;
  end if;

  perform pg_advisory_xact_lock(
    hashtext('doud_geometry_intelligence'),
    hashtext(p_scope || ':' || p_scope_id::text)
  );

  with scoped as (
    select
      g.dimension,
      public.doud_geometry_label(g.command, 128) as command,
      public.doud_geometry_label(g.host, 40) as host,
      g.captured_at
    from public.doud_campus_geometry_builds g
    where (p_scope = 'user' and g.user_id = p_scope_id)
       or (p_scope = 'team' and g.team_id = p_scope_id)
       or (p_scope = 'company' and g.enterprise_id = p_scope_id)
  ),
  counted as (
    select
      count(*)::integer as builds,
      count(*) filter (where dimension = '2d')::integer as builds_2d,
      count(*) filter (where dimension = '3d')::integer as builds_3d,
      count(*) filter (
        where dimension is distinct from '2d' and dimension is distinct from '3d'
      )::integer as builds_unknown
    from scoped
  ),
  command_ranked as (
    select command as name, count(*)::integer as n
    from scoped
    where command is not null
    group by command
    order by count(*) desc, command asc
    limit 24
  ),
  host_ranked as (
    select host as name, count(*)::integer as n
    from scoped
    where host is not null
    group by host
    order by count(*) desc, host asc
    limit 16
  ),
  command_rows as (
    select command, captured_at
    from scoped
    where command is not null
  ),
  command_latest as (
    select command, max(captured_at) as last_at
    from command_rows
    group by command
  ),
  sequence_ready as (
    select case
      when (select count(distinct captured_at) from command_rows) < 2 then '[]'::jsonb
      else coalesce((
        select jsonb_agg(to_jsonb(pick.command) order by pick.last_at asc, pick.command asc)
        from (
          select command, last_at
          from command_latest
          order by last_at desc, command desc
          limit 12
        ) pick
      ), '[]'::jsonb)
    end as sequence
  )
  select
    c.builds,
    c.builds_2d,
    c.builds_3d,
    c.builds_unknown,
    coalesce((
      select jsonb_agg(jsonb_build_object('name', name, 'count', n) order by n desc, name asc)
      from command_ranked
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object('name', name, 'count', n) order by n desc, name asc)
      from host_ranked
    ), '[]'::jsonb),
    s.sequence
  into v_builds, v_2d, v_3d, v_unknown, v_commands, v_hosts, v_sequence
  from counted c
  cross join sequence_ready s;

  if coalesce(v_builds, 0) = 0 then
    delete from public.doud_geometry_intelligence
    where scope = p_scope and scope_id = p_scope_id;
    return;
  end if;

  insert into public.doud_geometry_intelligence (
    scope, scope_id, builds, builds_2d, builds_3d, builds_unknown,
    commands, hosts, sequence, updated_at
  ) values (
    p_scope, p_scope_id, v_builds, v_2d, v_3d, v_unknown,
    v_commands, v_hosts, v_sequence, now()
  )
  on conflict (scope, scope_id) do update set
    builds = excluded.builds,
    builds_2d = excluded.builds_2d,
    builds_3d = excluded.builds_3d,
    builds_unknown = excluded.builds_unknown,
    commands = excluded.commands,
    hosts = excluded.hosts,
    sequence = excluded.sequence,
    updated_at = excluded.updated_at;
end;
$fn$;

-- Live path: one user, and that team or company only when the id is set.
create or replace function public.refresh_doud_geometry_intelligence(
  p_user_id uuid,
  p_team_id uuid default null,
  p_enterprise_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if p_user_id is not null then
    perform public.rebuild_doud_geometry_scope('user', p_user_id);
  end if;
  if p_team_id is not null then
    perform public.rebuild_doud_geometry_scope('team', p_team_id);
  end if;
  if p_enterprise_id is not null then
    perform public.rebuild_doud_geometry_scope('company', p_enterprise_id);
  end if;
end;
$fn$;

-- Backfill. Recomputes every scope that still has geometry rows, not one statement per build.
create or replace function public.rebuild_all_doud_geometry_intelligence()
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  r record;
begin
  for r in
    select distinct user_id as id
    from public.doud_campus_geometry_builds
    where user_id is not null
  loop
    perform public.rebuild_doud_geometry_scope('user', r.id);
  end loop;

  for r in
    select distinct team_id as id
    from public.doud_campus_geometry_builds
    where team_id is not null
  loop
    perform public.rebuild_doud_geometry_scope('team', r.id);
  end loop;

  for r in
    select distinct enterprise_id as id
    from public.doud_campus_geometry_builds
    where enterprise_id is not null
  loop
    perform public.rebuild_doud_geometry_scope('company', r.id);
  end loop;

  delete from public.doud_geometry_intelligence i
  where i.scope = 'user'
    and not exists (
      select 1 from public.doud_campus_geometry_builds g where g.user_id = i.scope_id
    );

  delete from public.doud_geometry_intelligence i
  where i.scope = 'team'
    and not exists (
      select 1 from public.doud_campus_geometry_builds g where g.team_id = i.scope_id
    );

  delete from public.doud_geometry_intelligence i
  where i.scope = 'company'
    and not exists (
      select 1 from public.doud_campus_geometry_builds g where g.enterprise_id = i.scope_id
    );
end;
$fn$;

revoke all on function public.doud_geometry_label(text, integer) from public;
revoke all on function public.rebuild_doud_geometry_scope(text, uuid) from public;
revoke all on function public.refresh_doud_geometry_intelligence(uuid, uuid, uuid) from public;
revoke all on function public.rebuild_all_doud_geometry_intelligence() from public;

grant execute on function public.doud_geometry_label(text, integer) to service_role;
grant execute on function public.rebuild_doud_geometry_scope(text, uuid) to service_role;
grant execute on function public.refresh_doud_geometry_intelligence(uuid, uuid, uuid) to service_role;
grant execute on function public.rebuild_all_doud_geometry_intelligence() to service_role;

select public.rebuild_all_doud_geometry_intelligence();

\echo == intelligence by scope ==
select scope, count(*) as intelligence_rows, coalesce(sum(builds), 0) as builds_counted
from public.doud_geometry_intelligence
group by scope
order by scope;

\echo == example user intelligence (no email, no scope id) ==
select builds, builds_2d, builds_3d, builds_unknown, commands, hosts, sequence
from public.doud_geometry_intelligence
where scope = 'user'
order by builds desc, updated_at desc
limit 1;

\echo == doud build training flag ==
select
  count(*) filter (where training) as doud_build_training_true,
  count(*) filter (where not training) as doud_build_training_false
from public.ooo_memory_events
where surface = 'doud' and action = 'build';

notify pgrst, 'reload schema';
