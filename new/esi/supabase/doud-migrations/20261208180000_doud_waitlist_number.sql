-- Personal Doud number. Random, unique, and not a signup order.
-- joined_at and signup_seq stay the private order. Apply on Doud only.

alter table public.doud_waitlist
  add column if not exists signup_seq bigint;

with ranked as (
  select
    user_id,
    row_number() over (order by joined_at asc, user_id)
      + coalesce((select max(signup_seq) from public.doud_waitlist), 0) as n
  from public.doud_waitlist
  where signup_seq is null
)
update public.doud_waitlist as waitlist
set signup_seq = ranked.n
from ranked
where waitlist.user_id = ranked.user_id
  and waitlist.signup_seq is null;

alter table public.doud_waitlist
  alter column signup_seq set not null;

create sequence if not exists public.doud_waitlist_signup_seq_seq;

select setval(
  'public.doud_waitlist_signup_seq_seq',
  coalesce((select max(signup_seq) from public.doud_waitlist), 1),
  (select count(*) > 0 from public.doud_waitlist)
);

alter table public.doud_waitlist
  alter column signup_seq set default nextval('public.doud_waitlist_signup_seq_seq');

alter sequence public.doud_waitlist_signup_seq_seq
  owned by public.doud_waitlist.signup_seq;

create unique index if not exists doud_waitlist_signup_seq_key
  on public.doud_waitlist (signup_seq);

alter table public.doud_waitlist
  add column if not exists doud_number integer;

create or replace function public.doud_next_number()
returns integer
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  floor_n integer := 1000;
  span integer := 9000;
  candidate integer;
  tries integer;
begin
  loop
    tries := 0;
    while tries < 40 loop
      candidate := floor_n + floor(random() * span)::integer;
      if not exists (
        select 1 from public.doud_waitlist where doud_number = candidate
      ) then
        return candidate;
      end if;
      tries := tries + 1;
    end loop;
    if span >= 900000000 then
      raise exception 'doud number space is full';
    end if;
    span := span * 10;
    if floor_n + span - 1 > 2147483647 then
      span := 2147483647 - floor_n + 1;
    end if;
  end loop;
end;
$$;

do $$
declare
  row_id uuid;
  picked integer;
  guard integer;
begin
  for row_id in
    select user_id
    from public.doud_waitlist
    where doud_number is null
    order by joined_at asc, user_id
  loop
    guard := 0;
    loop
      picked := public.doud_next_number();
      exit when not exists (
        select 1 from public.doud_waitlist where doud_number = picked
      );
      guard := guard + 1;
      if guard > 20 then
        raise exception 'could not backfill doud_number';
      end if;
    end loop;
    update public.doud_waitlist
    set doud_number = picked
    where user_id = row_id;
  end loop;
end;
$$;

alter table public.doud_waitlist
  alter column doud_number set not null;

alter table public.doud_waitlist
  drop constraint if exists doud_waitlist_doud_number_min;

alter table public.doud_waitlist
  add constraint doud_waitlist_doud_number_min check (doud_number >= 1000);

create unique index if not exists doud_waitlist_doud_number_key
  on public.doud_waitlist (doud_number);

create or replace function public.doud_waitlist_before_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    new.doud_number := old.doud_number;
    new.signup_seq := old.signup_seq;
    return new;
  end if;
  if new.doud_number is null then
    new.doud_number := public.doud_next_number();
  end if;
  return new;
end;
$$;

drop trigger if exists doud_waitlist_before_write on public.doud_waitlist;
create trigger doud_waitlist_before_write
  before insert or update on public.doud_waitlist
  for each row
  execute function public.doud_waitlist_before_write();

revoke all on function public.doud_next_number() from public;
revoke all on function public.doud_waitlist_before_write() from public;
grant execute on function public.doud_next_number() to service_role;
grant execute on function public.doud_waitlist_before_write() to service_role;

-- Same visibility as the other account columns: the owner may read their
-- own row. signup_seq is not in the grant, so the real order stays server-side.
grant select (user_id, email, status, joined_at, doud_number)
  on public.doud_waitlist
  to authenticated;

revoke select (signup_seq) on public.doud_waitlist from public, anon, authenticated;

drop policy if exists doud_waitlist_owner_read on public.doud_waitlist;
create policy doud_waitlist_owner_read
  on public.doud_waitlist
  for select
  to authenticated
  using (user_id = auth.uid());
