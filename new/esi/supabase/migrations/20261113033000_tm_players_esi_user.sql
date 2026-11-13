-- Link a Time Travel player to the ESI auth user. One player per account.
-- Existing rows stay unlinked until a signup or sign-in attaches them.

alter table public.tm_players
  add column if not exists user_id uuid references auth.users (id) on delete set null;

create unique index if not exists tm_players_user_id_key
  on public.tm_players (user_id);

notify pgrst, 'reload schema';
