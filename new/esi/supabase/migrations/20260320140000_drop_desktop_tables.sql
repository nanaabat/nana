-- Remove desktop app support (Electron auth handoff + project pairing codes).
-- DROP TRIGGER IF EXISTS ... ON table still errors if the table itself is missing;
-- guard with to_regclass so this is safe when tables are already gone.

do $$
begin
  if to_regclass('public.desktop_pairing_sessions') is not null then
    execute 'drop trigger if exists set_desktop_pairing_sessions_updated_at on public.desktop_pairing_sessions';
  end if;
  if to_regclass('public.desktop_auth_requests') is not null then
    execute 'drop trigger if exists set_desktop_auth_requests_updated_at on public.desktop_auth_requests';
  end if;
end $$;

drop table if exists public.desktop_pairing_sessions cascade;
drop table if exists public.desktop_auth_requests cascade;
