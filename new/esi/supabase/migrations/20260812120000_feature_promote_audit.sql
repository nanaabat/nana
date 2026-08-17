-- Feature promote audit + optional tryesi Promote evidence stamps.
-- Distinct from GitHub Promote (build alias): this records audience ring / travel changes.

create table if not exists public.feature_promote_audit (
  id uuid primary key default gen_random_uuid(),
  flag_key text not null,
  actor_email text not null,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null
    check (action in ('feature_promote', 'feature_rollback')),
  from_ring text,
  to_ring text,
  from_travel_stage text,
  to_travel_stage text,
  from_enabled boolean,
  to_enabled boolean,
  summary text,
  note text,
  created_at timestamptz not null default now(),
  constraint feature_promote_audit_flag_key_len check (char_length(flag_key) between 2 and 80),
  constraint feature_promote_audit_actor_email_len check (char_length(actor_email) between 3 and 200),
  constraint feature_promote_audit_summary_len check (summary is null or char_length(summary) <= 500),
  constraint feature_promote_audit_note_len check (note is null or char_length(note) <= 500)
);

create index if not exists idx_feature_promote_audit_created
  on public.feature_promote_audit (created_at desc);

create index if not exists idx_feature_promote_audit_flag
  on public.feature_promote_audit (flag_key, created_at desc);

alter table public.feature_promote_audit enable row level security;

revoke all on table public.feature_promote_audit from anon, authenticated;
grant select, insert on table public.feature_promote_audit to service_role;

-- Stamp that GitHub Promote (tryesi.com alias) has happened for this prod DB.
-- Written by release owners via admin API, or inferred from ESI_LAST_TRYESI_PROMOTE_AT env.
create table if not exists public.release_promote_events (
  id uuid primary key default gen_random_uuid(),
  deployment_uid text,
  noted_by text not null,
  note text,
  created_at timestamptz not null default now(),
  constraint release_promote_events_noted_by_len check (char_length(noted_by) between 3 and 200),
  constraint release_promote_events_uid_len
    check (deployment_uid is null or char_length(deployment_uid) <= 120),
  constraint release_promote_events_note_len check (note is null or char_length(note) <= 500)
);

create index if not exists idx_release_promote_events_created
  on public.release_promote_events (created_at desc);

alter table public.release_promote_events enable row level security;

revoke all on table public.release_promote_events from anon, authenticated;
grant select, insert on table public.release_promote_events to service_role;
