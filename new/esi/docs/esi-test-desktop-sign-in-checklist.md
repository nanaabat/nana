# esi-test: make web sign-in + desktop handoff work

If **Esi Desktop** opens the browser to `https://esi-test.vercel.app` but sign-in never completes (desktop stuck on “Waiting for sync…”), the web app or Supabase is usually misconfigured for that **exact host**.

## 1) Vercel project `esi-test` — environment variables

In **Vercel → esi-test → Settings → Environment Variables** (Production, and Preview if you use PR previews):

| Variable | Example / rule |
|----------|----------------|
| `NEXT_PUBLIC_APP_URL` | `https://esi-test.vercel.app` (no trailing slash) |
| `NEXT_PUBLIC_SUPABASE_URL` | Your **test** Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon key for that **same** project |
| `SUPABASE_SERVICE_ROLE_KEY` | (Optional) Service role key for the **same** project — improves `/api/desktop/auth/finalize` reliability on some RLS setups. **Server-only**; never expose to the client. |

After changing vars, **redeploy** so the Next.js build picks them up.

**Why:** `LoginForm` builds OAuth/magic-link `redirectTo` from `window.location.origin` at runtime, but server code and emails still depend on consistent `NEXT_PUBLIC_*` and Site URL alignment.

## 2) Supabase (same project as above) — URL configuration

**Authentication → URL Configuration**

- **Site URL:** `https://esi-test.vercel.app`  
  (or your canonical test domain if you use a custom hostname)

**Redirect URLs** — add **wildcard** entries so OAuth can return to the host you started on (required when **esi-test** and **esi-main** share one Supabase project):

- `https://esi-test.vercel.app/**`
- `https://esi-main.vercel.app/**`
- `http://localhost:3000/**` (optional, for local web dev)

Or run: `SUPABASE_ACCESS_TOKEN=sbp_... node scripts/sync-supabase-auth-urls.mjs`

**Why:** If `https://esi-test.vercel.app/auth/callback` is missing, Supabase falls back to **Site URL** (often `esi-main`) and you leave the test site after Google sign-in.

## 3) Google Cloud (if using “Continue with Google”)

In **Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client** used by Supabase:

- **Authorized JavaScript origins:** include `https://esi-test.vercel.app`
- **Authorized redirect URIs:** use the URIs **Supabase shows** for Google (usually on your Supabase project’s Auth → Providers → Google), not random paths on your app.

Supabase docs: the redirect URI is often like  
`https://<project-ref>.supabase.co/auth/v1/callback` — that must match Google.

## 4) Database: desktop auth tables on the **test** Supabase DB

Desktop handoff uses:

- `POST /api/desktop/auth/start` → inserts into `desktop_auth_requests`
- After browser sign-in → `GET /api/desktop/auth/finalize` → updates that row
- Desktop polls → `POST /api/desktop/auth/exchange`

If **`desktop_auth_requests` does not exist** on the Supabase project wired to esi-test, `/api/desktop/auth/start` returns **500** and nothing works.

Apply migrations to that project (Supabase SQL editor or `supabase db push` / your usual process). See repo migration: `supabase/migrations/*restore_desktop_tables*.sql`.

## 5) Quick verification (browser)

1. Open: `https://esi-test.vercel.app/login` (no desktop) — confirm Google / magic link works and you land on `/dashboard`.
2. From desktop, **Start sign-in** — browser should open login **with** `desktop_exchange_key_hash` in the URL. Complete sign-in; you should eventually see a **“Sign-in complete”** style page from `/api/desktop/auth/finalize` (or an explicit error text). If you see **finalize** error in the browser, read the message (wrong key, expired, no row).

## 6) Common failure modes

| Symptom | Likely cause |
|--------|----------------|
| OAuth error / redirect mismatch | Missing `https://esi-test.vercel.app/auth/callback` in Supabase Redirect URLs |
| Magic link goes to wrong host | `NEXT_PUBLIC_APP_URL` or Site URL not esi-test |
| Desktop: “Contacting Esi web” fails | Web down, or wrong base URL in desktop |
| Desktop: spins forever | Callback never ran finalize — cookie/redirect issue or **logged-in user sent to `/dashboard` instead of finalize** (fixed in `proxy.ts`). Or Supabase redirect misconfiguration. |
| `/api/desktop/auth/start` 500 | Missing `desktop_auth_requests` table or RLS/policy issue |

## Related code

- **Next.js 16 `proxy.ts`** sets `esi_desktop_exchange_key_hash` on `/login` when the query param is present, and **if the user is already logged in** it redirects to `/api/desktop/auth/finalize` (not `/dashboard`). Deploy this so desktop handoff completes; otherwise the desktop app can poll forever.
- Web callback: `app/auth/callback/route.ts`
- Login + desktop cookie: `app/(auth)/login/page.tsx`, `components/auth/LoginForm.tsx`
- Desktop auth API: `app/api/desktop/auth/start|finalize|exchange/route.ts`
