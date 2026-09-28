-- Extra Meet Doud intake answers. Nullable so rows booked before this still read.
-- New confirms always send every field. PostgREST needs a schema reload to see the columns.

alter table public.doud_meet_bookings add column if not exists company text;
alter table public.doud_meet_bookings add column if not exists location text;
alter table public.doud_meet_bookings add column if not exists team_size text;
alter table public.doud_meet_bookings add column if not exists making text;
alter table public.doud_meet_bookings add column if not exists found_us text;
alter table public.doud_meet_bookings add column if not exists notes text;

notify pgrst, 'reload schema';
