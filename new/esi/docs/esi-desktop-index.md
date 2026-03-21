# Esi Desktop Documentation (v3)

**Environments (web + desktop):** shared naming and promotion — **`esi-environments-test-vs-main.md`** (`test-esi-web` / `main-esi-web`, `test-esi-desktop` / `main-esi-desktop`).

This is the desktop documentation set to use before implementation.

## Current state
- Web app is browser-first in this repository.
- Electron desktop app lives under **`new/esi/new/desktop/`** (current renderer is a thin MVP; release flow uses Vercel + GitHub Releases per docs below).
- These docs are implementation contracts and readiness checklists.

## Legacy UI — documentation only (no shipped parity yet)
- **`esi-desktop-legacy-ui-reference.md`** — where legacy UI facts live now (source was removed from repo); **`index-*.css`** from a Program Files install as design reference; token excerpt + class map.
- **`esi-desktop-ui-parity-plan.md`** — how to reach **exact** parity later (e.g. Vite+React) without changing the Vercel / `esi-test` / download / OTA stack.

## Canonical files (read in order)
1. `esi-desktop-contract.md`
2. `esi-desktop-operations.md`
3. `esi-desktop-learnings-last-2-days.md`
4. Versioning policy section in `esi-desktop-operations.md` ("Version naming system (recommended)")
5. `esi-desktop-release-gates.md` (CI enforcement)
6. `esi-desktop-shipping-checklist.md` (pre-flight before stable)
7. `esi-desktop-test-matrix.md` (QA + automated cases per release)
8. Identity/data parity section in `esi-desktop-contract.md`
9. `esi-mvp-feedback-usage-and-observability.md` — crashes, user feedback, usage (web + desktop, MVP, no AI)
10. `esi-environments-test-vs-main.md` — test vs main for **web and desktop**; pre-scale readiness
11. *(Optional, planning)* `esi-desktop-legacy-ui-reference.md` + `esi-desktop-ui-parity-plan.md` — legacy UI capture + parity roadmap (see **Legacy UI** above)

## Required standards
- Every desktop update must be a higher version.
- Release automation must fail on `latest.yml`/route health issues.
- Use `esi-desktop-shipping-checklist.md` before each stable ship; run smoke/parity from `esi-desktop-test-matrix.md`.
- Prefer **staging auto-ship** + **manual CI approval** before promoting the same bundle to production (`esi-desktop-operations.md` — “Staging vs production”).
- **Crash reports, feedback, and usage** follow `esi-mvp-feedback-usage-and-observability.md` (include `surface: web | desktop` for analytics).

## Change control rule
Update this file first whenever desktop scope/status changes.
