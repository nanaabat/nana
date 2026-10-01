-- Doud Campus cohorts: who meets together, for which month, at which hour.
-- Placements are one cohort per person per program month.
-- Learning notes are staff signals used when month 3 groups are chosen.
-- Lounge chains stay in doud_campus_groups. A cohort may point at one.

create table if not exists public.doud_campus_cohorts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  program_month smallint not null,
  mix text not null,
  town_id text,
  day_pair text not null,
  time_of_day text not null,
  lounge_group_id uuid references public.doud_campus_groups (id) on delete set null,
  status text not null default 'forming',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint doud_campus_cohorts_name_len check (char_length(name) between 2 and 80),
  constraint doud_campus_cohorts_month check (program_month between 1 and 3),
  constraint doud_campus_cohorts_mix check (mix in ('same_town', 'mixed_towns', 'learned')),
  constraint doud_campus_cohorts_days check (day_pair in ('mon_wed', 'tue_thu')),
  constraint doud_campus_cohorts_time check (time_of_day in (
    'morning', 'afternoon', 'evening',
    'h0900', 'h1000', 'h1300', 'h1400', 'h1800', 'h1900'
  )),
  constraint doud_campus_cohorts_status check (status in ('forming', 'locked')),
  constraint doud_campus_cohorts_town check (
    (mix = 'same_town' and town_id in ('boston', 'new_york', 'pioneer_valley', 'other'))
    or (mix in ('mixed_towns', 'learned') and town_id is null)
  )
);

create index if not exists idx_doud_campus_cohorts_month
  on public.doud_campus_cohorts (program_month, status);

create table if not exists public.doud_campus_placements (
  cohort_id uuid not null references public.doud_campus_cohorts (id) on delete cascade,
  signup_id uuid not null references public.doud_campus_signups (id) on delete cascade,
  program_month smallint not null,
  placed_by text not null default '',
  created_at timestamptz not null default now(),
  primary key (cohort_id, signup_id),
  constraint doud_campus_placements_month check (program_month between 1 and 3),
  constraint doud_campus_placements_one_per_month unique (signup_id, program_month),
  constraint doud_campus_placements_placed_by_len check (char_length(placed_by) <= 200)
);

create index if not exists idx_doud_campus_placements_signup
  on public.doud_campus_placements (signup_id);

create or replace function public.doud_campus_placement_month()
returns trigger
language plpgsql
as $$
declare
  month_value smallint;
begin
  select program_month into month_value
  from public.doud_campus_cohorts
  where id = new.cohort_id;
  if month_value is null then
    raise exception 'cohort missing';
  end if;
  new.program_month := month_value;
  return new;
end;
$$;

drop trigger if exists doud_campus_placements_set_month on public.doud_campus_placements;
create trigger doud_campus_placements_set_month
  before insert or update of cohort_id on public.doud_campus_placements
  for each row execute function public.doud_campus_placement_month();

create table if not exists public.doud_campus_learning_notes (
  id uuid primary key default gen_random_uuid(),
  signup_id uuid not null references public.doud_campus_signups (id) on delete cascade,
  cohort_id uuid references public.doud_campus_cohorts (id) on delete set null,
  signal text not null,
  body text not null default '',
  author_email text not null,
  created_at timestamptz not null default now(),
  constraint doud_campus_learning_signal check (
    signal in ('showing_up', 'making', 'stuck', 'quiet', 'note')
  ),
  constraint doud_campus_learning_body_len check (char_length(body) <= 2000),
  constraint doud_campus_learning_author_len check (char_length(author_email) between 6 and 200)
);

create index if not exists idx_doud_campus_learning_signup
  on public.doud_campus_learning_notes (signup_id, created_at desc);

alter table public.doud_campus_cohorts enable row level security;
alter table public.doud_campus_placements enable row level security;
alter table public.doud_campus_learning_notes enable row level security;

comment on table public.doud_campus_cohorts is
  'A campus meeting group: program month, city mix, day and hour, optional lounge chain.';
comment on table public.doud_campus_placements is
  'One cohort per student per program month.';
comment on table public.doud_campus_learning_notes is
  'Staff signals about a student, used when later months are placed.';
