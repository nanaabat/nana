-- Idempotent OOO history ingest from Rhino/desktop (same vault.id on any PC).

alter table public.ooo_events
  add column if not exists client_event_id text null;

create unique index if not exists idx_ooo_events_project_client_event
  on public.ooo_events (project_id, client_event_id)
  where client_event_id is not null;

comment on column public.ooo_events.client_event_id is
  'Stable id from Rhino OOO History row — dedupes reconnect / multi-PC sync for the same vault.id';
