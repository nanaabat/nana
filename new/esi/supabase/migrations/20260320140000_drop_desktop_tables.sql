-- Remove desktop app support (Electron auth handoff + project pairing codes).

drop trigger if exists set_desktop_pairing_sessions_updated_at on public.desktop_pairing_sessions;
drop trigger if exists set_desktop_auth_requests_updated_at on public.desktop_auth_requests;

drop table if exists public.desktop_pairing_sessions cascade;
drop table if exists public.desktop_auth_requests cascade;
