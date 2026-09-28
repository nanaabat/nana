-- Allow one-hour meeting choices on Doud Campus signups.
-- Older rows may still say morning, afternoon, or evening.

alter table public.doud_campus_signups
  drop constraint if exists doud_campus_signups_time_of_day_check;

alter table public.doud_campus_signups
  add constraint doud_campus_signups_time_of_day_check
  check (time_of_day in (
    'morning',
    'afternoon',
    'evening',
    'h0900',
    'h1000',
    'h1300',
    'h1400',
    'h1800',
    'h1900'
  ));
