# Which web app does the desktop talk to?

There is **no production URL hardcoded** in `main.js`. The app resolves **one** hosted Esi origin at runtime:

- **APIs:** `/api/desktop/auth/start`, `/api/me`, `/api/projects`, `/api/desktop/info`, `/api/desktop/updates/...`
- **Browser:** “Open web” and **Start sign-in** use **`shell.openExternal`** (system browser).
- **Channels:** **esi-test** vs **esi-main** are chosen by **build-time** `ESI_WEB_BASE_URL` in CI (or your env), not by branch names inside the app.

## Resolution order

1. **`ESI_WEB_BASE_URL`** — primary. Set in **GitHub Actions** when building the installer (test job → `TEST_ESI_WEB_BASE_URL`, promote job → `MAIN_ESI_WEB_BASE_URL`). Also works when running `npm run dev` / `electron .` locally.
2. **`NEXT_PUBLIC_APP_URL`** — if Electron is launched from a shell that already has monorepo env (e.g. loaded `.env`).
3. **`%APPDATA%\Esi\esi-web-config.json`** — optional override:

```json
{ "webBaseUrl": "https://esi-test.vercel.app" }
```

4. **Bundled `esi-web-default.json`** — in the packaged app (`resources/`), produced by **`npm run web:default`** before `electron-builder`. That script writes **`ESI_WEB_BASE_URL`** into the file at build time.
5. **Unpackaged dev:** if available, desktop reads `NEXT_PUBLIC_APP_URL` from monorepo env files in `new/esi`. It prefers channel-specific files first:
   - branch `staging` (or `ESI_DESKTOP_CHANNEL=test|staging`) -> `.env.test.local`
   - branch `main` (or `ESI_DESKTOP_CHANNEL=main|prod`) -> `.env.main.local`
   - then fallback order: `.env.local`, `.env.development.local`, `.env.test.local`, `.env.main.local`, `.env`
6. **Unpackaged dev fallback only:** `http://localhost:3000` (local Next dev). **Packaged** installers without (1)–(5) get **no** URL until configured (see logs / status bar).

## CI: esi-test vs esi-main

| Workflow / job | Sets `ESI_WEB_BASE_URL` to | Example |
|----------------|----------------------------|---------|
| Test desktop build | `TEST_ESI_WEB_BASE_URL` / secret | `https://esi-test.vercel.app` |
| Promote / main rebuild | `MAIN_ESI_WEB_BASE_URL` / secret | `https://esi-main.vercel.app` |

See **`esi-desktop-release-test-and-main.yml`**: each build runs `npm run web:default` with the right env so the **installer** embeds the matching host.

## `write-web-default.cjs` (CI safety)

- If **`ESI_WEB_BASE_URL`** is set → bake that URL into `build/esi-web-default.json`.
- If **CI** is detected (`CI`, `GITHUB_ACTIONS`, `GITLAB_CI`) and **no** URL is set → **fail the build** (prevents shipping an installer with a silent localhost default).
- Local builds without env → **warn** and use `http://localhost:3000` for dev-only installers.

## Supabase / OAuth

Add the same host(s) you use above to **Supabase → Authentication → URL configuration** (redirect URLs and site URL).
