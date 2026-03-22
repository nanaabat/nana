# Point **esi-test** at the latest desktop build (x64)

**Stack:** GitHub branch **`staging`** → Vercel project **`esi-test`** → **`https://esi-test.vercel.app`**. See `docs/esi-environments-test-vs-main.md` (Canonical mapping).

## What gets built by default

- **`npm run release:win:prepare`** (and CI) builds **one** Windows installer: **x64**, with names like `Esi-Windows-x64-Setup-<version>.exe`.
- It writes **`latest.yml`**, **`latest-x64.yml`**, and **`x64/latest.yml`** (same content) so the web app + auto-updater can use **per-arch URLs** even before you ship ia32.

## See it on esi-test (Vercel)

1. **Publish artifacts** to a stable URL your Next app can read. Typical: **GitHub Release** tag `desktop-test` (see `.github/workflows/esi-desktop-release-test-and-main.yml`).
2. In the **esi-test** Vercel project → **Environment variables** (Production + Preview as needed), set:

   ```text
   ESI_DESKTOP_RELEASE_BASE_URL=https://github.com/<OWNER>/<REPO>/releases/download/desktop-test/
   ```

   Use the same **test** URL your users hit for the web app (e.g. **`https://esi-test.vercel.app`**) when configuring redirects and desktop `ESI_WEB_BASE_URL` / `NEXT_PUBLIC_APP_URL`.

   Use your real owner/repo. If the release is **private**, also set **`ESI_DESKTOP_RELEASE_AUTH_TOKEN`** (classic PAT with `repo` scope).

3. **Redeploy** esi-test (or wait for the next deploy) so the server picks up the env var.
4. **Check:**
   - `https://<esi-test-host>/api/desktop/info` — should show `installerArch: "x64"`, `downloadUrl`, `updateFeedUrls.x64`, etc.
   - Download page (Settings or `/download/desktop`) — **Test site** banner if `NEXT_PUBLIC_ESI_SITE_TIER=test`.

## Local / manual upload (no GitHub)

Copy into the Next repo:

`public/desktop-release/latest.yml`, `latest-x64.yml`, `x64/latest.yml`, and the `.exe` / `.blockmap` next to them — same layout as the release zip. Do not commit large binaries unless your team allows it; prefer GitHub Release + `ESI_DESKTOP_RELEASE_BASE_URL`.

## When you add ia32 later

Use **`npm run release:win:prepare:dual`** (or CI job change) so both installers exist; the API already has routes for **`ia32/latest.yml`**.

## Security before you point production traffic here

See **`docs/esi-push-security-checklist.md`** — HTTPS release URLs, token scope, test vs prod isolation, signing.
