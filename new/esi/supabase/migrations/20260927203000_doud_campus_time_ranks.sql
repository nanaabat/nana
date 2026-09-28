-- Ranked Monday and Wednesday hours for Doud Campus grouping.
-- Older rows keep day_pair and time_of_day. New rows also store time_ranks in preference order.

alter table public.doud_campus_signups
  add column if not exists time_ranks jsonb not null default '[]'::jsonb;

alter table public.doud_campus_signups
  drop constraint if exists doud_campus_signups_time_ranks_array;

alter table public.doud_campus_signups
  add constraint doud_campus_signups_time_ranks_array
  check (jsonb_typeof(time_ranks) = 'array');
