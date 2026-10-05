-- How a Doud host built geometry: host, dimension, command, hashes, counts, vault refs.
-- Tenant columns isolate a company. Mesh bytes and Line ciphertext stay out.
-- training on ooo_memory_events stays false for this backfill.

alter table public.doud_campus_geometry_builds
  add column if not exists team_id uuid;

alter table public.doud_campus_geometry_builds
  add column if not exists enterprise_id uuid;

alter table public.doud_campus_geometry_builds
  add column if not exists dimension text;

alter table public.doud_campus_geometry_builds
  add column if not exists source_key text;

alter table public.ooo_memory_events
  add column if not exists source_key text;

alter table public.doud_campus_geometry_builds
  drop constraint if exists doud_campus_geometry_dimension_check;

alter table public.doud_campus_geometry_builds
  add constraint doud_campus_geometry_dimension_check
  check (dimension is null or dimension in ('2d', '3d'));

create unique index if not exists idx_doud_campus_geometry_source
  on public.doud_campus_geometry_builds (source_key)
  where source_key is not null;

create unique index if not exists idx_ooo_memory_events_source
  on public.ooo_memory_events (source_key)
  where source_key is not null;

create index if not exists idx_doud_campus_geometry_enterprise
  on public.doud_campus_geometry_builds (enterprise_id, captured_at desc)
  where enterprise_id is not null;

create index if not exists idx_doud_campus_geometry_team
  on public.doud_campus_geometry_builds (team_id, captured_at desc)
  where team_id is not null;

comment on column public.doud_campus_geometry_builds.dimension is
  '2d or 3d. Rhino and Revit are 3d. Illustrator, InDesign, and Photoshop are 2d. An explicit dimension on the event wins.';

comment on column public.doud_campus_geometry_builds.team_id is
  'Team for this person when they hold a seat. Null when they do not.';

comment on column public.doud_campus_geometry_builds.enterprise_id is
  'Company for this person when they hold a seat. Training reads must filter on this id.';

comment on column public.doud_campus_geometry_builds.source_key is
  'Idempotency key. analytics:<event id> or moment:<moment id>.';

comment on column public.ooo_memory_events.source_key is
  'Idempotency key shared with the geometry index when both rows come from the same event.';

-- Session helpers. Not kept after this connection.
create or replace function pg_temp.doud_short_ref(raw text)
returns text
language sql
immutable
as $$
  select case
    when raw is null then null
    when btrim(raw) ~* '^(e2e:v1:|enc:v1:)' then null
    when position('@' in raw) > 0 then null
    when char_length(btrim(raw)) between 1 and 80 then btrim(raw)
    else null
  end
$$;

create or replace function pg_temp.doud_command_ref(raw text)
returns text
language sql
immutable
as $$
  select case
    when raw is null then null
    when btrim(raw) ~* '^(e2e:v1:|enc:v1:)' then null
    when position('@' in raw) > 0 then null
    when lower(btrim(raw)) in ('unknown', 'rhino_action') then null
    when char_length(btrim(raw)) = 0 then null
    else left(btrim(raw), 128)
  end
$$;

create or replace function pg_temp.doud_build_dimension(host text, command text, explicit text)
returns text
language sql
immutable
as $$
  select case
    when lower(btrim(coalesce(explicit, ''))) in ('2d', '3d') then lower(btrim(explicit))
    when lower(coalesce(host, '')) ~ '(^|[^a-z0-9])(rhino|revit)([^a-z0-9]|$)' then '3d'
    when lower(coalesce(host, '')) ~ '(^|[^a-z0-9])(illustrator|indesign|photoshop)([^a-z0-9]|$)' then '2d'
    when coalesce(command, '') ~* '^(e2e:v1:|enc:v1:)' then null
    when lower(coalesce(command, '')) ~ '(^|[^a-z0-9])(rhino|revit)([^a-z0-9]|$)' then '3d'
    when lower(coalesce(command, '')) ~ '(^|[^a-z0-9])(illustrator|indesign|photoshop)([^a-z0-9]|$)' then '2d'
    else null
  end
$$;

create or replace function pg_temp.doud_hash_ref(raw text)
returns text
language sql
immutable
as $$
  select case
    when raw is null then null
    when lower(btrim(raw)) ~ '^[a-f0-9]{16,128}$' then lower(btrim(raw))
    else null
  end
$$;

create or replace function pg_temp.doud_count_ref(raw text)
returns integer
language sql
immutable
as $$
  select case
    when raw is null then null
    when btrim(raw) ~ '^[0-9]+$' and btrim(raw)::numeric between 0 and 1000000 then btrim(raw)::integer
    else null
  end
$$;

create or replace function pg_temp.doud_bytes_ref(raw text)
returns bigint
language sql
immutable
as $$
  select case
    when raw is null then null
    when btrim(raw) ~ '^[0-9]+$' and btrim(raw)::numeric between 0 and 2000000000 then btrim(raw)::bigint
    else null
  end
$$;

create temp table esi_doud_geometry_backfill_stage (
  user_id uuid not null,
  team_id uuid,
  enterprise_id uuid,
  kind text not null,
  host text,
  dimension text,
  command text,
  vault_id text,
  project_id text,
  content_hash text,
  object_count integer,
  byte_size bigint,
  captured_at timestamptz not null,
  source_key text not null
);

-- Analytics geometry events. command.used mirrored from another geometry event is skipped
-- so one user action is one row, matching the live path.
insert into esi_doud_geometry_backfill_stage (
  user_id, team_id, enterprise_id, kind, host, dimension, command,
  vault_id, project_id, content_hash, object_count, byte_size, captured_at, source_key
)
select
  e.user_id,
  seat.team_id,
  coalesce(seat.enterprise_id, company.enterprise_id),
  e.event,
  pg_temp.doud_short_ref(left(btrim(coalesce(e.connector, '')), 40)),
  pg_temp.doud_build_dimension(e.connector, e.props->>'command', e.props->>'dimension'),
  pg_temp.doud_command_ref(e.props->>'command'),
  pg_temp.doud_short_ref(e.props->>'vault_id'),
  pg_temp.doud_short_ref(e.props->>'project_id'),
  coalesce(
    pg_temp.doud_hash_ref(e.props->>'content_hash'),
    pg_temp.doud_hash_ref(e.props->>'blob_hash'),
    pg_temp.doud_hash_ref(e.props->>'canonical_hash'),
    pg_temp.doud_hash_ref(e.props->>'semantic_hash'),
    pg_temp.doud_hash_ref(e.props->>'sha256'),
    (
      select pg_temp.doud_hash_ref(item)
      from jsonb_array_elements_text(
        case
          when jsonb_typeof(e.props->'geometry_pool_hashes') = 'array'
            then e.props->'geometry_pool_hashes'
          else '[]'::jsonb
        end
      ) as item
      where pg_temp.doud_hash_ref(item) is not null
      limit 1
    )
  ),
  coalesce(
    pg_temp.doud_count_ref(e.props->>'object_count'),
    pg_temp.doud_count_ref(e.props->>'entity_count'),
    (
      select nullif(count(*)::integer, 0)
      from jsonb_array_elements_text(
        case
          when jsonb_typeof(e.props->'geometry_pool_hashes') = 'array'
            then e.props->'geometry_pool_hashes'
          else '[]'::jsonb
        end
      ) as item
      where pg_temp.doud_hash_ref(item) is not null
    )
  ),
  pg_temp.doud_bytes_ref(e.props->>'byte_size'),
  e.created_at,
  'analytics:' || e.id::text
from public.analytics_events e
left join lateral (
  select tm.team_id, t.enterprise_id
  from public.customer_team_members tm
  join public.customer_teams t on t.id = tm.team_id
  where tm.user_id = e.user_id
    and tm.status = 'active'
  order by tm.created_at asc
  limit 1
) seat on true
left join lateral (
  select em.enterprise_id
  from public.customer_enterprise_members em
  where em.user_id = e.user_id
  order by em.created_at asc
  limit 1
) company on true
where e.user_id is not null
  and e.event in (
    'record.submitted',
    'echo.seal',
    'command.used',
    'land.completed',
    'tip_cad.committed'
  )
  and not (
    e.event = 'command.used'
    and coalesce(e.props->>'source', '') in (
      'record.submitted',
      'echo.seal',
      'land.completed',
      'tip_cad.committed'
    )
  );

insert into esi_doud_geometry_backfill_stage (
  user_id, team_id, enterprise_id, kind, host, dimension, command,
  vault_id, project_id, content_hash, object_count, byte_size, captured_at, source_key
)
select
  m.owner_id,
  seat.team_id,
  coalesce(seat.enterprise_id, company.enterprise_id),
  'ooo.moment',
  pg_temp.doud_short_ref(left(btrim(coalesce(m.host_tool, '')), 40)),
  pg_temp.doud_build_dimension(m.host_tool, m.command, null),
  pg_temp.doud_command_ref(m.command),
  pg_temp.doud_short_ref(m.vault_id),
  null,
  null,
  null,
  null,
  coalesce(m.recorded_at, m.created_at),
  'moment:' || m.id::text
from public.ooo_moments m
left join lateral (
  select tm.team_id, t.enterprise_id
  from public.customer_team_members tm
  join public.customer_teams t on t.id = tm.team_id
  where tm.user_id = m.owner_id
    and tm.status = 'active'
  order by tm.created_at asc
  limit 1
) seat on true
left join lateral (
  select em.enterprise_id
  from public.customer_enterprise_members em
  where em.user_id = m.owner_id
  order by em.created_at asc
  limit 1
) company on true
where m.owner_id is not null;

insert into public.doud_campus_geometry_builds (
  user_id, team_id, enterprise_id, kind, host, dimension, command,
  vault_id, project_id, content_hash, object_count, byte_size, captured_at, source_key
)
select
  user_id, team_id, enterprise_id, kind, host, dimension, command,
  vault_id, project_id, content_hash, object_count, byte_size, captured_at, source_key
from esi_doud_geometry_backfill_stage
on conflict (source_key) where source_key is not null do nothing;

insert into public.ooo_memory_events (
  user_id, enterprise_id, team_id, surface, action, project_id, byte_size, training, created_at, source_key
)
select
  user_id,
  enterprise_id,
  team_id,
  'doud',
  'build',
  coalesce(project_id, vault_id),
  byte_size,
  false,
  captured_at,
  source_key
from esi_doud_geometry_backfill_stage
on conflict (source_key) where source_key is not null do nothing;

drop table esi_doud_geometry_backfill_stage;

\echo == backfill counts ==
select
  count(*) as geometry_builds,
  count(*) filter (where content_hash is not null) as with_hash,
  count(*) filter (where content_hash is null) as hash_null,
  count(*) filter (where dimension = '3d') as dim_3d,
  count(*) filter (where dimension = '2d') as dim_2d,
  count(*) filter (where dimension is null) as dim_unknown,
  count(*) filter (where source_key like 'analytics:%') as from_analytics,
  count(*) filter (where source_key like 'moment:%') as from_moments,
  count(*) filter (where team_id is not null) as with_team,
  count(*) filter (where enterprise_id is not null) as with_company
from public.doud_campus_geometry_builds;

select kind, count(*) as rows
from public.doud_campus_geometry_builds
group by kind
order by kind;

select surface, action, training, count(*) as rows
from public.ooo_memory_events
where surface = 'doud'
group by surface, action, training
order by action, training;

notify pgrst, 'reload schema';
