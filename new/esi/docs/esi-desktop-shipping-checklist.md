# Esi Desktop — Pre-flight shipping checklist

Run this **before** promoting a desktop build to production (or before calling a release “done”).  
It ties together versioning, CI gates, and QA.

**Related docs**

- `esi-environments-test-vs-main.md` — **test-esi-web** / **main-esi-web** and **test-esi-desktop** / **main-esi-desktop**
- `esi-mvp-feedback-usage-and-observability.md` — crashes, feedback, usage (web + desktop)
- `esi-desktop-operations.md` — version naming, OTA bundle, policy
- `esi-desktop-release-gates.md` — what CI must enforce
- `esi-desktop-test-matrix.md` — automated + manual cases per release
- `esi-desktop-contract.md` — API, security, identity/sync expectations

---

## 1. Scope frozen

- [ ] Release notes / changelog entry drafted (even for tiny fixes).
- [ ] Known **non-goals** for this release noted (avoid scope creep mid-ship).

---

## 2. Version & artifacts

- [ ] **SemVer bumped** vs **currently published** stable (strictly greater — see § “Slight fixes” below).
- [ ] **CI guard:** Pushes to `staging` run `.github/scripts/verify-desktop-semver-bump.mjs` — if anything under `new/esi/new/desktop/` changes (except `package-lock.json` / `.md`), `package.json` **`version` must change** in the same push or the workflow **fails** before build.
- [ ] Built artifacts match policy: `latest.yml` + installer + `.blockmap` for the same version.
- [ ] **`latest.yml`, installer, and `.blockmap` deployed in one step** (CI job or single publish script) so new installs and OTA cannot drift — see `esi-desktop-operations.md` (“Publishing to the web”).
- [ ] `latest.yml` `path` / `version` match the files actually uploaded to the release location.
- [ ] Download URL and update-feed URL both resolve to **this** release (no mixed versions).

---

## 3. CI / automation (release gates)

- [ ] **Version gate:** candidate `latest.yml` version > stable (fail if not).
- [ ] **YAML integrity:** required fields; installer + blockmap HTTP 200.
- [ ] **Route health:** update feed + download return 200; download non-empty.
- [ ] **Artifact parity:** feed and download agree on file/version (and hashes if you check them).

Details: `esi-desktop-release-gates.md`.

---

## 4. QA (before stable)

- [ ] `esi-desktop-test-matrix.md` **blocking** rows executed for this build ID.
- [ ] Packaged **Windows** installer tested (not dev-only): sign-in, pairing (if in scope), commit, OTA from **N-1 → N** if applicable.
- [ ] **Web ↔ desktop parity** spot-check: same user, projects, timeline, activity for at least one project.

---

## 5. Security & trust

- [ ] HTTPS-only production endpoints; no accidental `http://` base URL in prod builds.
- [ ] Auth handoff: short-lived codes, no tokens in client/server logs.
- [ ] Windows build is code-signed (Authenticode) for release channels; timestamp server enabled.
- [ ] Signing cert + password secrets configured in CI environment:
  - `ESI_WIN_SIGN_CERT_BASE64`
  - `ESI_WIN_SIGN_CERT_PASSWORD`
  - optional: `ESI_DESKTOP_PUBLISHER_NAME`, `ESI_WIN_SIGN_TIMESTAMP_URL`
- [ ] SmartScreen support note ready for first installs while certificate reputation is still building.

---

## 6. Backend & data

- [ ] Supabase / API migrations applied in **target** environment before clients hit it.
- [ ] Identity and sync contract unchanged or **documented** if intentionally changed (`esi-desktop-contract.md`).

---

## 7. Operations

- [ ] Monitoring/alerts for auth, pairing, upload, and update routes (as applicable).
- [ ] **Rollback plan:** forward-fix only — next release is a **higher** version (see operations doc).
- [ ] Support knows: version string, build ID, where to download full installer if OTA fails.

---

## 8. Ship & verify

- [ ] Promote artifacts + routes to production.
- [ ] Re-run **minimal** post-deploy checks: `GET` update YAML + `GET` download 200.
- [ ] Optional: install N-1 in VM, confirm updater sees N (or document manual install path).

---

## Slight fixes — how users already on a version get them

Electron’s auto-updater compares **SemVer strings**. If the fix ships under the **same** version as what users have installed, clients will **not** treat it as an update.

**What to do**

1. **Bump at least PATCH** (`0.2.5` → `0.2.6`) for any change you want delivered via OTA, including tiny fixes.
2. **Rebuild** the installer and regenerate **`latest.yml`** + **`.blockmap`** for that new version.
3. **Publish** those files to the same update feed + download location your app already uses.
4. Users get the fix when the app **checks for updates** (per your product: on startup, on timer, or on restart after you call `checkForUpdates`). They should **not** need a full reinstall unless OTA is broken or you explicitly ship “install-only” guidance.

**Summary:** *slight fix* = still a **new, higher version** on the server; OTA delivers it automatically once the client sees `latest.yml` with a greater version than `app.getVersion()`.

---

## Branches & local repo hygiene

- **Desktop CI** runs on **`staging`** pushes only. **`production`** is not what triggers the desktop workflow.
- **Optional parity:** After a desktop ship, merge or cherry-pick the same commits to **`production`** if that branch should reflect the same `new/esi/new/desktop/package.json` version (e.g. internal tooling). Not required for Vercel or the GitHub `desktop-*` feeds.
- **Workflow file:** The copy under `new/esi/.github/workflows/` is for reference; GitHub uses **repo root** `.github/workflows/`. Keep them aligned when editing.
- **Clean working tree:** Large unrelated `git status` noise (mass deletes, local experiments) makes it easy to miss what you’re committing. Prefer a **clean tree** or **stash** before version bumps and `staging` pushes so only intentional files ship.

---

## Sign-off (optional)

| Role | Name | Date | OK |
|------|------|------|-----|
| Release owner | | | |
| QA | | | |
