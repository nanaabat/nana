-- Photo tags: tap a place on the image, then pick the person.

alter table public.esi_moment_tags
  add column if not exists x_pct real;

alter table public.esi_moment_tags
  add column if not exists y_pct real;

alter table public.esi_moment_tags
  add column if not exists cell_key text;

comment on column public.esi_moment_tags.x_pct is
  'Horizontal pin on the tagged image, 0-100.';
comment on column public.esi_moment_tags.y_pct is
  'Vertical pin on the tagged image, 0-100.';
comment on column public.esi_moment_tags.cell_key is
  'Process cell this pin sits on, typeIndex-stepIndex. Empty means cover.';
