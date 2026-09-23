-- One Memory Engine Unit per unique OOO moment per profile.

alter table public.esi_mnem_burns
  add column if not exists dedupe_key text;

create unique index if not exists esi_mnem_burns_user_dedupe_uidx
  on public.esi_mnem_burns (user_id, dedupe_key);

-- PostgREST must see the new table, otherwise every burn insert fails with
-- "Could not find the table 'public.esi_mnem_burns' in the schema cache".
notify pgrst, 'reload schema';
