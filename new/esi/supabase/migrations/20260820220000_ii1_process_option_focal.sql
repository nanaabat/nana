-- Owner crop for each collage / process face. Missing column is swallowed on insert.
alter table public.esi_moment_process_options
  add column if not exists focal text;

comment on column public.esi_moment_process_options.focal is
  'Owner frame: look 1 as "x y zoom"; optional second triple is look 3. Viewers replay these crops.';
