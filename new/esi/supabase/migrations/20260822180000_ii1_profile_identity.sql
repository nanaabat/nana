-- II.I identity: names, birthday, country insights, signup method.
alter table public.esi_profiles
  add column if not exists first_name text not null default '',
  add column if not exists last_name text not null default '',
  add column if not exists birthday date,
  add column if not exists country_code text,
  add column if not exists signup_provider text;

comment on column public.esi_profiles.first_name is 'Given name collected at II.I onboarding.';
comment on column public.esi_profiles.last_name is 'Family name collected at II.I onboarding.';
comment on column public.esi_profiles.birthday is 'Date of birth for age insights (not shown publicly by default).';
comment on column public.esi_profiles.country_code is 'ISO 3166-1 alpha-2 from signup IP (insights).';
comment on column public.esi_profiles.signup_provider is 'email | google - how the account was created.';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'esi_profiles_signup_provider_check'
  ) then
    alter table public.esi_profiles
      add constraint esi_profiles_signup_provider_check
      check (signup_provider is null or signup_provider in ('email', 'google'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'esi_profiles_country_code_check'
  ) then
    alter table public.esi_profiles
      add constraint esi_profiles_country_code_check
      check (country_code is null or country_code ~ '^[A-Z]{2}$');
  end if;
end $$;
