# Which web app does the desktop talk to?

The app resolves **one** hosted Esi origin at runtime:

- **APIs:** `/api/desktop/auth/start`, `/api/me`, `/api/projects`, `/api/desktop/info`, `/api/desktop/updates/...`
- **Browser:** “Open web” and **Connect** use **`shell.openExternal`** (system browser) to `/desktop/connect`.
- **Channels:** **esi-test** vs **production (tryesi.com)** are chosen by **build-time** `ESI_WEB_BASE_URL` in CI (or your env).

## Resolution order

1. **`ESI_WEB_BASE_URL`** primary. Set in **GitHub Actions** when building the installer (test job → `TEST_ESI_WEB_BASE_URL`, promote job → `MAIN_ESI_WEB_BASE_URL`). Also works when running `npm run dev` / `electron .` locally.
2. **`NEXT_PUBLIC_APP_URL`** if Electron is launched from a shell that already has monorepo env (e.g. loaded `.env`).
3. **`%APPDATA%\Esi\esi-web-config.json`** optional override:

```json
{ "webBaseUrl": "https://esi-test.vercel.app" }
```

4. **Bundled `esi-web-default.json`** in the packaged app (`resources/`), produced by **`npm run web:default`** before `electron-builder`. That script writes **`ESI_WEB_BASE_URL`** into the file at build time.
5. **Unpackaged dev:** if available, desktop reads `NEXT_PUBLIC_APP_URL` from monorepo env files in `new/esi`.
6. **Unpackaged dev fallback:** `http://localhost:3000`.
7. **Packaged with no config:** `https://tryesi.com`.

Sticky `https://esi-main.vercel.app` (env, config, or bundled) is normalized at runtime to **`https://tryesi.com`** so auth redirects match the public host.

## CI: staging Desk vs main Desk

| Git / channel | Desk API host | Example |
|---------------|---------------|---------|
| **staging** push → test desktop release | `TEST_ESI_WEB_BASE_URL` | `https://esi-test.vercel.app` |
| **main** → main desktop release | `MAIN_ESI_WEB_BASE_URL` | `https://tryesi.com` |

Do not point a staging Desk build at tryesi.com, or a main Desk build at esi-test. Sign-in and updates must match that host’s Supabase project.

See **`esi-desktop-release-test-and-main.yml`**: each build runs `npm run web:default` with the right env so the **installer** embeds the matching host.

## `write-web-default.cjs` (CI safety)

- If **`ESI_WEB_BASE_URL`** is set → bake that URL into `build/esi-web-default.json`.
- If **CI** is detected (`CI`, `GITHUB_ACTIONS`, `GITLAB_CI`) and **no** URL is set → **fail the build** (prevents shipping an installer with a silent localhost default).
- Local builds without env → **warn** and use `http://localhost:3000` for dev-only installers.

## Supabase / OAuth

Add the same host(s) you use above to **Supabase → Authentication → URL configuration** (redirect URLs and site URL), including `https://tryesi.com/auth/callback`.
