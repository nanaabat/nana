-- PostgREST needs a schema reload and service_role DML on Meet Doud bookings.
-- Without select, insert().select() fails closed and the page shows a server error.

grant select, insert, update, delete on table public.doud_meet_bookings to service_role;

drop policy if exists doud_meet_bookings_service_all on public.doud_meet_bookings;
create policy doud_meet_bookings_service_all
  on public.doud_meet_bookings
  for all
  to service_role
  using (true)
  with check (true);

notify pgrst, 'reload schema';
