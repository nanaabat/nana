-- Line bodies store caption (≤280) plus up to 5 trailing media proxy URLs.
-- The original 280 check rejected any Line with more than ~1 short media URL.

alter table public.esi_ii1_lines
  drop constraint if exists esi_ii1_lines_body_len;

alter table public.esi_ii1_lines
  add constraint esi_ii1_lines_body_len
  check (char_length(body) > 0 and char_length(body) <= 4000);

comment on constraint esi_ii1_lines_body_len on public.esi_ii1_lines is
  'Caption stays ≤280 in app; storage allows caption + up to 5 media URL lines (max 4000).';
