# Desktop OTA updates (no manual reinstall)

**See also:** [Esi desktop app — UI/UX & backend](./esi-desktop-app-ui-ux-and-backend.md) (IPC, `net.fetch`, API list).

**OTA only upgrades when `latest.yml` has a higher semver** than the running app (e.g. 0.2.4 → 0.2.5). Rebuilding the same version and republishing does **not** trigger an update for users already on that version—bump **patch** in `desktop/package.json`, run `dist:win`, then sync/deploy.

Installed Esi uses **electron-updater** with a **generic** feed served by the web app:

- Feed base: `https://esi.design/api/desktop/updates/windows`
- Updater requests: `.../latest.yml`, then the installer and `.blockmap` listed in that file.

**Browser UI:** `GET /api/desktop/info` returns the same `version` / filename as `latest.yml`, plus human-readable times (`releaseDateFormatted` from YAML when present, `installerUpdatedFormatted` from the installer file `mtime` on the server). Re-publish `latest.yml` + binaries whenever you ship a new desktop build.

## What you ship (each version)

From the `desktop/` folder:

1. Bump **`version`** in `desktop/package.json` (semver).
2. Run **`npm run dist:win`**. This **regenerates `release/latest.yml`** — the browser (`/api/desktop/info`) and OTA **only** read that file, not `package.json`. If you skip this step, the site keeps showing an old version (e.g. 0.2.1).
3. Optional check: **`npm run verify:release`** (fails if `package.json` ≠ `latest.yml`).
4. **Sync into the web app** (so browsers and serverless hosts see the same files without `../desktop`):

   ```bash
   cd esi
   npm run sync:desktop-release
   ```

   This copies `latest.yml`, the installer, and `.blockmap` into **`public/desktop-release/`**. The API prefers that folder when `DESKTOP_RELEASE_DIR` is unset.

5. Commit/deploy **esi** (including `public/desktop-release/` if your host serves the Next app from this repo—or copy those three files to `DESKTOP_RELEASE_DIR` on a VPS).

6. Deploy/restart the **web** app so `/api/desktop/info` and update routes pick up the new files.

Users on older builds get **auto-download** (default) and install **on quit/restart** (`autoInstallOnAppQuit`).

## Server filesystem (`DESKTOP_RELEASE_DIR`)

API routes resolve the release directory in this order:

1. **`DESKTOP_RELEASE_DIR`** — absolute path on the host.
2. **`public/desktop-release/`** — after `npm run sync:desktop-release` (bundled with deploy).
3. **`../desktop/release`** — local monorepo fallback.

If none of these exist or lack `latest.yml`, OTA and `/api/desktop/download/windows` will 404.

## Installed app behavior

- **Update feed host** is **`https://esi.design`** for packaged builds (not the user’s “API base URL” field), so localhost or a wrong URL in settings does not break updates.
- Override for staging: launch with env **`ESI_UPDATE_FEED_BASE`** (e.g. `https://staging.esi.design`).

## GitHub Actions (build artifacts automatically)

If your repository root contains both `desktop/` and `esi/` (see `../.github/workflows/desktop-windows-release.yml`):

1. Push changes under `desktop/**` to `main`, or run the workflow manually (**Actions → Desktop Windows release → Run workflow**).
2. Download the uploaded artifact **esi-desktop-windows-*** from the run summary.
3. Extract files into the directory your production server uses for **`DESKTOP_RELEASE_DIR`**, or attach them to your deploy step.

The workflow sets `CSC_IDENTITY_AUTO_DISCOVERY=false` so Windows runners do not require code-signing symlinks.

## One-time install

Only the **first** install needs the Windows setup exe (from the website or internal share). After that, **push versions** by publishing new artifacts + `latest.yml` as above.
