-- PostgREST / service_role need table grants; schema reload so ship Line works.

grant select, insert, update, delete on table public.esi_ii1_lines to service_role;
grant select, insert, update, delete on table public.esi_dm_message_reactions to service_role;

grant select, insert, update, delete on table public.esi_ii1_lines to authenticated;
grant select, insert, delete on table public.esi_dm_message_reactions to authenticated;

notify pgrst, 'reload schema';
