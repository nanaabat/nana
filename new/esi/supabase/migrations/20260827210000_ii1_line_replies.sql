-- II.I Line chains: add-on replies linked to a root Line (public feed shows roots only).

alter table public.esi_ii1_lines
  add column if not exists reply_to_line_id uuid null
    references public.esi_ii1_lines (id) on delete set null,
  add column if not exists root_line_id uuid null
    references public.esi_ii1_lines (id) on delete cascade;

create index if not exists esi_ii1_lines_root_created_idx
  on public.esi_ii1_lines (root_line_id, created_at asc)
  where root_line_id is not null;

create index if not exists esi_ii1_lines_reply_to_idx
  on public.esi_ii1_lines (reply_to_line_id)
  where reply_to_line_id is not null;

create index if not exists esi_ii1_lines_feed_roots_idx
  on public.esi_ii1_lines (created_at desc)
  where reply_to_line_id is null and archived_at is null;

comment on column public.esi_ii1_lines.reply_to_line_id is
  'Parent Line when this row is an add-on reply; null for root Lines on the public feed.';
comment on column public.esi_ii1_lines.root_line_id is
  'Root Line id for chain queries; equals own id for roots, points at root for add-ons.';

notify pgrst, 'reload schema';
