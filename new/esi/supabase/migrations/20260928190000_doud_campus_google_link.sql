-- School email stays on doud_campus_signups.email.
-- google_email and user_id are the Google account they actually sign in with.
-- Those two addresses do not have to match. Existing rows are left in place.

alter table public.doud_campus_signups
  add column if not exists google_email text;

alter table public.doud_campus_signups
  drop constraint if exists doud_campus_signups_google_email_shape;

alter table public.doud_campus_signups
  add constraint doud_campus_signups_google_email_shape
  check (
    google_email is null
    or (
      char_length(google_email) between 3 and 320
      and position('@' in google_email) > 1
    )
  );

create index if not exists idx_doud_campus_signups_user_id
  on public.doud_campus_signups (user_id);

comment on column public.doud_campus_signups.email is
  'School email from Join Campus. Not the Google login.';

comment on column public.doud_campus_signups.google_email is
  'Google account email used to sign in. Does not have to match email.';

comment on column public.doud_campus_signups.user_id is
  'Auth user id for the Google account that signed in. Later visits look up this id.';
