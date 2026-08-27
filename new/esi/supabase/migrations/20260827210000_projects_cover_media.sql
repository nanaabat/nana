-- Manual vault cover for II.I profile pins / feed vault cards.
-- Cover media is owner-uploaded or copied from a published moment (mm: / s3m: refs).
-- Never Echo tip CAD or viewport PNGs.

alter table public.projects
  add column if not exists cover_media_url text,
  add column if not exists cover_media_kind text,
  add column if not exists cover_from_moment_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'projects_cover_media_kind_check'
  ) then
    alter table public.projects
      add constraint projects_cover_media_kind_check
      check (
        cover_media_kind is null
        or cover_media_kind in ('photo', 'video')
      );
  end if;
end $$;

comment on column public.projects.cover_media_url is
  'Manual II cover media ref (mm: or s3m:). Used as vault pin / feed visual in.';
comment on column public.projects.cover_media_kind is
  'photo or video for cover_media_url.';
comment on column public.projects.cover_from_moment_id is
  'Optional source moment id when cover was set from a published post.';
