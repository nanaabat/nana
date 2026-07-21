-- Meeting Zoom nudges: keep pre_meeting_reminder_sent_at for the ~1 hour email,
-- add a ~5 minute leading nudge, and a post-meeting testing report prompt.

alter table public.beta_intro_bookings
  add column if not exists five_min_reminder_sent_at timestamptz;

alter table public.beta_intro_bookings
  add column if not exists post_meeting_report_sent_at timestamptz;

comment on column public.beta_intro_bookings.pre_meeting_reminder_sent_at is
  'When the ~1 hour pre-meeting Zoom reminder was sent.';

comment on column public.beta_intro_bookings.five_min_reminder_sent_at is
  'When the ~5 minute leading Zoom reminder was sent.';

comment on column public.beta_intro_bookings.post_meeting_report_sent_at is
  'When the post-meeting testing report prompt was sent.';
