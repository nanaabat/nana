-- Store Supabase refresh token alongside access token so the desktop app can
-- renew JWTs without forcing a full browser sign-in every hour.

alter table public.desktop_auth_requests
  add column if not exists supabase_refresh_token text null;

comment on column public.desktop_auth_requests.supabase_refresh_token is
  'Supabase Auth refresh token; returned once to desktop at /api/desktop/auth/exchange.';
