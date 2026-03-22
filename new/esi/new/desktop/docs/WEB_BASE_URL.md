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

4. **Bundled `esi-web-default.json`** — next to the packaged app (`resources/`, written by `npm run web:default` at build time from `ESI_WEB_BASE_URL`). Lets installed apps resolve the correct host without shell env.
5. Default: **`http://localhost:3000`**

## CI (GitHub Actions)

- **Test feed (`desktop-test`):** build step sets **`ESI_WEB_BASE_URL`** from **`TEST_ESI_WEB_BASE_URL`** (secret or default `https://esi-test.vercel.app`). The bundled default matches that host.
- **Main feed (`desktop-main`):** the promote job **rebuilds** the Windows installer with **`ESI_WEB_BASE_URL`** from **`MAIN_ESI_WEB_BASE_URL`** so the main-channel `.exe` talks to production web, not the test artifact.

## Supabase

Add the same host(s) to **Supabase → Authentication → URL configuration** (redirect URLs and site URL) so Google OAuth and magic links match the live deployment.
