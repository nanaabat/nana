# Esi Desktop Operations (v3)

## Release policy (non-negotiable)
- **Every desktop change requires a higher version** than the currently published build.
- This includes tiny fixes: bump at least **patch** (`X.Y.Z -> X.Y.(Z+1)`).
- Never republish the same version expecting OTA to move users.

## Version naming system (recommended)
- Use strict **SemVer**: `MAJOR.MINOR.PATCH`.
- Keep optional codename in UI/docs only (do **not** replace SemVer in artifacts).

### Bump rules
- **PATCH** (`X.Y.Z -> X.Y.Z+1`): bug fix, perf fix, logging, small UX improvements.
- **MINOR** (`X.Y -> X.Y+1.0`): new user-visible capability, new route/flow, feature flags enabled by default.
- **MAJOR** (`X -> X+1.0.0`): breaking compatibility, security model reset, installer/updater behavior change requiring migration.

### Build/release identifiers
- For CI artifacts use: `X.Y.Z+build.<runId>` (internal only).
- For prerelease channels use: `X.Y.Z-rc.N` / `X.Y.Z-beta.N` (never publish prerelease tags to stable feed).

### Stable feed rule
- Stable OTA feed must always move forward; never downgrade semver on stable.
## OTA source of truth
- `latest.yml` is authoritative for update availability.
- Users update only when `latest.yml.version` > installed app version.
- Release bundle must include exactly:
  - `latest.yml`
  - `Esi Setup X.Y.Z.exe`
  - `Esi Setup X.Y.Z.exe.blockmap`

## Publishing to the web: manual vs automatic (what’s best?)

**Goal:** New users (website **Download**) and existing users (**OTA** / `latest.yml`) must see the **same** version — never “feed says 0.2.7 but download is still 0.2.6.”

| Approach | Pros | Cons |
|----------|------|------|
| **Fully automatic (recommended)** | One pipeline uploads **installer + `latest.yml` + `.blockmap`** together; fewer human mistakes; gates run every time | Requires CI setup (GitHub Actions, etc.) and secrets for upload target |
| **Semi-automatic** | Script you run locally or in CI: `publish-desktop-release.ps1` copies the three files to blob/static host in one command | Still easy to skip a file if the script isn’t mandatory |
| **Manual (drag-and-drop)** | No pipeline to build | High risk: update `latest.yml` but forget new `.exe`, or upload `.exe` but stale YAML — **avoid for production** |

**Best practice:** Treat **one release = one atomic deploy**:

1. CI builds Windows artifacts after a version bump (e.g. git tag `desktop-v0.2.8` or `release/desktop/*`).
2. A single job uploads **all three** artifacts to the same place your app serves:
   - static folder (e.g. `public/desktop-release/` on deploy), **or**
   - object storage (S3, R2, Azure Blob) + CDN, **or**
   - release asset attached to a GitHub Release that your site proxies.
3. **Download** route and **update** route must read from **that same folder/object prefix** (or the same “current release” pointer), so they cannot drift.
4. After deploy, CI runs **route health + artifact parity** gates (`esi-desktop-release-gates.md`).

**Do you *have* to automate?** No — but for “we need to make sure this happens,” **automation (or one mandatory script) is the reliable answer.** Manual upload should only be a fallback with a checklist and two-person review.

**Implementation sketch (when desktop returns to the repo):**

- **GitHub Actions `workflow_dispatch` or `push` tags:** `electron-builder --win` → upload `dist/*.exe`, `*.blockmap`, `latest.yml` → trigger web deploy if the web app serves those files.
- **Version source:** bump `package.json` / `electron-builder` version **once**; `latest.yml` is generated from that build — never hand-edit version in YAML without matching the binary.

## Staging vs production (recommended workflow)

**Shared vocabulary:** Use **`test-esi-desktop`** → **`main-esi-desktop`** in runbooks and CI; mirror the web app with **`test-esi-web`** → **`main-esi-web`**. Full table and promotion rules: **`esi-environments-test-vs-main.md`**.

**Intent:** Every desktop ship is **one atomic bundle** (installer + `latest.yml` + blockmap), but **not every build** should hit real users. Use **two destinations** and a **human approval** step before “main.”

| Stage | What happens | Who / how |
|--------|----------------|-----------|
| **Test / staging** | On each candidate build (e.g. every push to `main` or every tagged beta), CI **automatically** uploads the full bundle to a **staging** path or preview URL. | Fully automatic after gates that are safe for non-prod (build succeeds, basic smoke). |
| **Production (“main”)** | The **same** artifacts (or a rebuild from the **same git SHA** after approval) deploy to the URL your **public** Download + stable OTA use. | **Blocked until approval** — not an informal “did someone say yes in Slack?” |

**Does this sound good?** Yes — it matches how teams avoid shipping broken installers to everyone while still testing end-to-end updates.

**Important details**

1. **Separate URLs or paths for staging vs prod**  
   - Example: `…/desktop-release-staging/latest.yml` vs `…/desktop-release/latest.yml`.  
   - Production desktop builds must point **only** at the prod feed. Staging builds can point at the staging feed so QA gets real OTA behavior without touching public users.

2. **Approval should live in CI, not memory**  
   - Use **GitHub Environments** (or equivalent) with **required reviewers** on the job that uploads to prod.  
   - That *is* the automated “ask every time”: the pipeline **pauses** until a maintainer clicks **Approve** — then it promotes to main.

3. **Versioning**  
   - Staging can use **prerelease** SemVer (`0.3.0-beta.2`) on a **staging feed only**; stable feed stays `MAJOR.MINOR.PATCH` only (see “Stable feed rule” above).  
   - When you promote to prod, ship a **release** version that is **greater** than last stable (often drop the prerelease label and bump patch/minor as needed).

4. **Promote the same bits**  
   - Best: approve deployment of the **artifacts already tested in staging** (same checksums), not a silent rebuild without re-running gates.

5. **After “yes” to main**  
   - Still run **production** release gates (`esi-desktop-release-gates.md`) and smoke checks (`esi-desktop-test-matrix.md` subset) against the **live** prod URLs.

## Required release automation checks (must fail build on error)
1. **Version bump gate**
   - Fail if `latest.yml` version is not greater than currently deployed/stable version.
2. **YAML integrity gate**
   - Fail if `path` in `latest.yml` does not match published installer file.
   - Fail if blockmap file for that installer is missing.
3. **Route health gate**
   - Verify update feed route: `GET /api/desktop/updates/windows/latest.yml` returns `200`.
   - Verify download route: `GET /api/desktop/download/windows` returns `200` and non-zero content length.
4. **Artifact parity gate**
   - Fail if update route and download route point to different versions/files.

## Pre-release checklist
See also `esi-desktop-shipping-checklist.md` for a full pre-flight runbook.

1. Build installer artifacts.
2. Confirm semver bump over last published version.
3. Validate `latest.yml` integrity (version/path/hash/files).
4. Publish artifacts to production release path.
5. Run route health checks for update + download endpoints.
6. Smoke test desktop sign-in, commit flow, and project sync.

## Post-release verification
- Existing desktop client checks update feed and sees newer version.
- OTA download starts and applies on restart/quit.
- New install from website matches same version as OTA.
- Web and desktop show consistent project data and commit history.

## Recovery checklist
- If users are stuck on old version: check semver first.
- If route health fails: verify deployment path + server permissions.
- If sign-in fails: verify desktop HTTP transport path and auth route responses.
- If commits fail: verify API auth and upload route behavior.

## Additional considerations teams often miss
- **Code signing / SmartScreen** strategy for Windows trust.
- **Rollback plan** for bad releases (how to republish safely with higher hotfix version).
- **Crash/error telemetry** so desktop failures are observable.
- **Backward compatibility** for tokens/sessions and DB schema changes.
- **Offline behavior** expectations (queue or explicit unsupported state).
- **Performance limits** for large files and upload retries.
- **Security**: token storage, minimal scopes, secure auth handoff.

## Further considerations (often overlooked)

Use this as a backlog of “desktop + release hygiene” topics beyond versioning, OTA, and staging/prod.

### Distribution & caching
- **`latest.yml` caching:** CDNs and browsers can cache YAML; use **short TTL** or **versioned URLs** if needed so clients don’t see stale “no update” after you ship.
- **Installers** with unique filenames per version can be **long-cache immutable**; avoid reusing one filename for different bits.

### Trust & Windows reality
- **SmartScreen / reputation:** new signing certs or rare binaries get warnings; plan **support copy** and optional **EV cert** if budget allows.
- **Antivirus false positives:** occasional quarantine of new builds; have a **VirusTotal** check in CI and a **vendor submission** path.

### Product & compliance
- **In-app release notes** linked to version (even a URL) so users know what changed.
- **Auto-update consent** and **privacy policy** coverage for desktop (telemetry, crash reports, update checks).
- **Minimum supported client version** vs **API changes:** define how the server rejects **too-old** desktops (clear error, forced upgrade path).

### Enterprise & networking
- **Corporate proxies / SSL inspection:** test installs on locked-down networks; document proxy env vars if you support them.
- **Offline / air-gapped:** explicit UX (“can’t check for updates”) vs silent failure.

### Operations & resilience
- **Immutable archive** of shipped installers + `latest.yml` (S3 versioning, GitHub Releases) for **support and forensics** — not only “current” files.
- **Certificate expiry calendar** for code signing; renew before builds break.
- **Synthetic monitoring:** ping prod **update** + **download** routes on a schedule; alert on non-200.
- **Staged rollout (optional):** internal ring → % of users → 100% if you add that layer later (custom or third-party update service).

### Engineering quality
- **Crash-free rate / update success** metrics (even minimal) to know if a release regressed adoption.
- **Supply chain:** pin Electron; track **CVEs**; optional **SBOM** for compliance.
- **Update failure UX:** disk full, permission denied, download interrupted — retriable, human-readable errors.

## How to make the process better over time

1. **Tighten feedback loops:** after each prod ship, check adoption (rough version histogram) and crash spike in the first 24–48h.
2. **CI summary artifacts:** every run posts **version, SHA, staging URL** into the workflow summary so QA never hunts for links.
3. **Postmortem template** for bad releases (what broke gates, what we add to `esi-desktop-test-matrix.md`).
4. **One owner per release** (name in checklist) so approval and comms don’t get dropped.
5. **Rehearse rollback** as “ship hotfix **N+1**” — not reverting files in place — so the team isn’t deciding under fire.

## Crashes, user feedback, and usage (web + desktop)

For **MVP**: how users **send crash reports**, how the team **learns from failures**, **other feedback channels**, and a **non-AI** plan to record **how users use web vs desktop** — see **`esi-mvp-feedback-usage-and-observability.md`**.

Desktop-specific crash contract: `esi-desktop-contract.md` — **Crash reporting & diagnostics**.

