-- Beta application tools intake + reject → future pipeline.
alter table public.beta_code_requests
  add column if not exists cad_softwares text[] not null default '{}',
  add column if not exists versioning_tools text[] not null default '{}',
  add column if not exists tools_other text,
  add column if not exists rejection_reason text,
  add column if not exists future_category text,
  add column if not exists rejection_email_sent_at timestamptz;

comment on column public.beta_code_requests.cad_softwares is
  'CAD / design apps the applicant selected (multi).';
comment on column public.beta_code_requests.versioning_tools is
  'Versioning / PDM / file sync tools selected (multi).';
comment on column public.beta_code_requests.tools_other is
  'Free-text other tools when Other is selected.';
comment on column public.beta_code_requests.rejection_reason is
  'Admin reason id when status=rejected.';
comment on column public.beta_code_requests.future_category is
  'Future-options pipeline category derived from rejection_reason.';
comment on column public.beta_code_requests.rejection_email_sent_at is
  'When the thank-you / stay-in-touch email was sent after reject.';

create index if not exists beta_code_requests_future_category_idx
  on public.beta_code_requests (future_category)
  where future_category is not null;
