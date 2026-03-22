# Which web app does the desktop talk to?

The desktop calls **one** hosted Esi site for:

- **APIs:** `/api/desktop/auth/start`, `/api/desktop/info`, `/api/desktop/updates/...`, etc.
- **Browser:** “Open web” opens `/login` (signed out) or `/dashboard` (signed in) on that same host.
- **Updates:** Windows auto-updater loads `latest.yml` from that host’s `/api/desktop/updates/windows/...`.

## Resolution order

1. **`ESI_WEB_BASE_URL`** — set in CI when building the installer (recommended), or in the shell when running `npm run dev` / `electron .`.
2. **`NEXT_PUBLIC_APP_URL`** — used if you run Electron from the monorepo with env loaded (e.g. local dev).
3. **`%APPDATA%\Esi\esi-web-config.json`** — optional file override (power users / testing):

```json
{ "webBaseUrl": "https://esi-test.vercel.app" }
```

4. Default: **`http://localhost:3000`**

## CI (GitHub Actions)

The workflow sets **`ESI_WEB_BASE_URL`** from **`TEST_ESI_WEB_BASE_URL`** (defaults to `https://esi-test.vercel.app`) so staging builds embed the test web host. Merge to main production can use **`MAIN_ESI_WEB_BASE_URL`** when you add a parallel build step.

## Supabase

Add the same host(s) to **Supabase → Authentication → URL configuration** (redirect URLs and site URL) so Google OAuth and magic links match the live deployment.
