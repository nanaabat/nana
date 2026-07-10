-- Tools intake on warm joins (/join-beta).
alter table public.beta_warm_joins
  add column if not exists cad_softwares text[] not null default '{}',
  add column if not exists versioning_tools text[] not null default '{}',
  add column if not exists tools_other text;

comment on column public.beta_warm_joins.cad_softwares is
  'CAD / design apps selected on /join-beta.';
comment on column public.beta_warm_joins.versioning_tools is
  'Versioning / PDM / file sync tools selected on /join-beta.';
comment on column public.beta_warm_joins.tools_other is
  'Free-text other tools.';
