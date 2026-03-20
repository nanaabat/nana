-- Extended project fields: public path segment, design README, license, template

alter table public.projects
  add column if not exists slug text,
  add column if not exists owner_slug text,
  add column if not exists license text,
  add column if not exists readme text,
  add column if not exists template_key text;

-- Backfill slug / owner_slug for existing rows
update public.projects
set
  slug = coalesce(
    nullif(
      lower(regexp_replace(regexp_replace(trim(title), '[^a-zA-Z0-9]+', '-', 'g'), '^-|-$', '', 'g')),
      ''
    ),
    'project-' || left(id::text, 8)
  )
where slug is null or slug = '';

update public.projects
set owner_slug = coalesce(owner_slug, 'user-' || left(replace(owner_id::text, '-', ''), 8))
where owner_slug is null or owner_slug = '';

create unique index if not exists idx_projects_owner_id_slug on public.projects(owner_id, slug);
