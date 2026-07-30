-- esi-test disk recovery: run in Supabase SQL Editor when the project responds.
-- Project: esi-test (yxpoedffiylcjpbhzumt)
--
-- If queries time out, upgrade disk or pause/restore the project first.

-- 1) See what's using space in state-files
select
  split_part(name, '/', 1) as top_prefix,
  count(*) as files,
  pg_size_pretty(sum(coalesce((metadata->>'size')::bigint, 0))) as total_size
from storage.objects
where bucket_id = 'state-files'
group by 1
order by sum(coalesce((metadata->>'size')::bigint, 0)) desc;

-- 2) Rhino viewport PNGs (safe to purge on test — re-captured on next Rhino save)
--    Run this first if disk is full; usually the biggest win.
delete from storage.objects
where bucket_id = 'state-files'
  and name like '%/ooo-viewports/%';

-- 3) Orphans: storage objects not referenced anywhere in the app
with referenced as (
  select storage_path as path
  from public.state_files
  where storage_path is not null
    and storage_path not like 'cas://%'
  union
  select storage_path from public.cas_objects
  union
  select payload->>'viewport_storage_path'
  from public.ooo_events
  where coalesce(payload->>'viewport_storage_path', '') <> ''
  union
  select source_storage_path from public.ooo_staging_sets where source_storage_path is not null
  union
  select target_storage_path from public.ooo_staging_sets where target_storage_path is not null
)
delete from storage.objects o
where o.bucket_id = 'state-files'
  and o.name not in (select path from referenced where path is not null);

-- 4) Re-check disk (Settings → Compute and Disk should drop below 8 GB)
select
  count(*) as files,
  pg_size_pretty(sum(coalesce((metadata->>'size')::bigint, 0))) as total_size
from storage.objects
where bucket_id = 'state-files';
