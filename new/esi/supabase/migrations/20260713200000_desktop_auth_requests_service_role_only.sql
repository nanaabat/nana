-- Lock down desktop_auth_requests to service role only.
-- Anon/authenticated clients must not insert, read, or update auth handoff rows
-- (tokens live on these rows until exchange). Service role bypasses RLS.

drop policy if exists "Public can insert desktop auth requests" on public.desktop_auth_requests;
drop policy if exists "Public can read desktop auth requests" on public.desktop_auth_requests;
drop policy if exists "Public can update desktop auth requests" on public.desktop_auth_requests;

revoke all on table public.desktop_auth_requests from anon, authenticated;

-- Ensure service_role retains DML (bypasses RLS; still needs table privileges).
grant select, insert, update, delete on table public.desktop_auth_requests to service_role;
