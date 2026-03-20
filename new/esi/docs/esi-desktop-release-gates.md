# Esi Desktop Release Gates (CI-ready)

Use this file to implement release blocking checks in CI/CD.

For human QA steps mapped to these gates, see `esi-desktop-test-matrix.md`.  
For the full pre-flight runbook (including “slight fixes” / OTA), see `esi-desktop-shipping-checklist.md`.

## Inputs
- `CANDIDATE_LATEST_YML_URL` (e.g. deployed preview or production endpoint)
- `CANDIDATE_DOWNLOAD_URL`
- `STABLE_LATEST_YML_URL` (current production/stable)

## Gate 0 — Source change ⇒ SemVer bump (pre-build, `staging` push)
Implemented by `.github/scripts/verify-desktop-semver-bump.mjs` in the **Desktop release** workflow.

- If any file under `new/esi/new/desktop/` changes (except `package-lock.json` and `*.md`), the diff **`new/esi/new/desktop/package.json` must include a change to the `"version"` field** in the same push.
- Skipped when `github.event.before` is missing or all zeros (`workflow_dispatch`, new branch).

This prevents “we shipped signing/installer fixes but the site still shows 0.2.4”.

## Gate 1 — Version bump (mandatory)
Fail if candidate `latest.yml.version` is not strictly greater than stable.

## Gate 2 — YAML integrity
Fail if:
- `version` missing
- `path` missing
- installer referenced by `path` is unavailable
- matching `.blockmap` is unavailable

## Gate 3 — Route health
Fail if:
- `GET /api/desktop/updates/windows/latest.yml` != 200
- `GET /api/desktop/download/windows` != 200
- download content-length is 0 or missing

## Gate 4 — Artifact parity
Fail if download artifact filename/version differs from candidate `latest.yml.path`/`version`.

## Gate 5 — Smoke API behavior (desktop critical)
Fail if any endpoint is missing or non-expected status behavior:
- `POST /api/desktop/auth/start`
- `POST /api/desktop/auth/exchange`
- `POST /api/desktop/auth/finalize`
- `POST /api/desktop/pairing/claim`

## Gate 6 — Data consistency checks (web <-> desktop)
Fail if contract checks are violated:
- same authenticated user id maps to same project access in web and desktop-token flows
- commits written by desktop are visible in web project timeline
- activity counts include desktop-created commits consistently

## Example GitHub Actions checks (pseudo)
```bash
# 1) fetch YAMLs
curl -fsS "$CANDIDATE_LATEST_YML_URL" -o candidate.yml
curl -fsS "$STABLE_LATEST_YML_URL" -o stable.yml

# 2) parse versions and compare (use node/python script)
# fail if candidate <= stable

# 3) validate candidate path assets
# curl candidate installer + blockmap, fail on non-200

# 4) route health
curl -fsS "$CANDIDATE_LATEST_YML_URL" >/dev/null
curl -fsSI "$CANDIDATE_DOWNLOAD_URL" | grep -i "200" >/dev/null

# 5) invoke smoke auth/pairing routes against test env
# fail on unexpected statuses
```

## Enforcement rule
No release to stable unless all gates pass.
