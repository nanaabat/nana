# Esi Desktop — Release Test Matrix (QA + automation)

Use this document **every desktop release** once the Electron client and `/api/desktop/*` routes exist again. It complements:

- `esi-desktop-release-gates.md` — CI blocking gates
- `esi-desktop-contract.md` — behavioral + identity/sync contract
- `esi-desktop-operations.md` — versioning and OTA rules

---

## Release record (copy per run)

| Field | Value |
|--------|--------|
| Release candidate version (SemVer) | |
| `latest.yml` URL (staging/prod) | |
| Installer download URL | |
| Web app base URL | |
| Supabase project (test vs prod) | |
| Tester | |
| Date | |
| Build / CI run ID | |

**Pass criteria:** all **blocking** automated checks green **and** all **blocking** manual cases pass. Non-blocking items are noted inline.

---

## A. Automated checks (blocking)

Map these to CI jobs from `esi-desktop-release-gates.md`. Treat any failure as **release-blocker**.

| ID | Area | Check | Expected | Notes |
|----|------|--------|----------|--------|
| AUTO-01 | Version | Parse `latest.yml`; `version` strictly **>** last stable | Pass comparison script | Same version republish does **not** trigger OTA |
| AUTO-02 | YAML | `version`, `path` present; referenced installer returns **200** | OK | |
| AUTO-03 | YAML | `.blockmap` for same basename returns **200** | OK | |
| AUTO-04 | Routes | `GET /api/desktop/updates/windows/latest.yml` → **200**, body parses | OK | |
| AUTO-05 | Routes | `GET /api/desktop/download/windows` → **200**, `Content-Length` > 0 | OK | |
| AUTO-06 | Parity | Filename + version in `latest.yml` match download response headers / artifact | OK | Optional: hash compare if published |
| AUTO-07 | Auth API | `POST /api/desktop/auth/start` — schema validation, rate-limit headers present | 2xx/4xx per spec, no 5xx | Use test env + test user |
| AUTO-08 | Auth API | `POST /api/desktop/auth/exchange` — invalid/expired token → controlled error | No stack traces; no token leakage | |
| AUTO-09 | Pairing | `POST /api/desktop/pairing/claim` — invalid code → 4xx | OK | |
| AUTO-10 | Contract | Optional script: web session `user_id` vs desktop token path `user_id` match for same account | Equal | Run against staging with service role / test harness if available |

**Suggested tooling:** `curl` + small Node script for semver + YAML parse; Playwright/API tests for auth routes; artifact download in CI with size assertion.

---

## B. Manual QA — Sign-in & session

**Environment:** clean VM or user profile; no cached desktop tokens. Use HTTPS staging or production as appropriate.

| ID | Case | Steps | Expected | Blocking |
|----|------|--------|----------|----------|
| MAN-SI-01 | Happy path handoff | From desktop, start sign-in; complete browser OAuth; return to app | Desktop shows signed-in state; no stuck spinner | Yes |
| MAN-SI-02 | Cancel sign-in | Start sign-in; close browser before completing | Desktop returns to signed-out; clear message | Yes |
| MAN-SI-03 | Expired / reused handoff | Attempt to reuse old auth URL or exchange code twice | Second use fails safely; user prompted to sign in again | Yes |
| MAN-SI-04 | Network loss mid-sign-in | Disable network during exchange/finalize; re-enable | Recoverable: retry or explicit error; no corrupt session | Yes |
| MAN-SI-05 | Token persistence | Sign in; quit app; reopen | Still signed in (if product policy); or forces re-auth consistently | Yes |
| MAN-SI-06 | Sign out | Sign out from desktop | Tokens cleared; server-side session invalid per contract; web unaffected incorrectly | Yes |
| MAN-SI-07 | Windows HTTP path | Sign in on **packaged** Win build (not only dev) | No generic “fetch failed”; use `net.fetch` path per contract | Yes |

**Evidence:** screenshots of desktop signed-in state + browser URL bar redacted; app log export if available.

---

## C. Manual QA — Pairing (project ↔ folder)

| ID | Case | Steps | Expected | Blocking |
|----|------|--------|----------|----------|
| MAN-PR-01 | Claim valid code | Create pairing on web; enter code in desktop | Project linked; folder path saved | Yes |
| MAN-PR-02 | Wrong code | Enter invalid/expired code | Clear error; no partial link | Yes |
| MAN-PR-03 | Different user | Pairing code from user A on desktop signed in as B | Denied; no cross-user binding | Yes |
| MAN-PR-04 | Revocation | Revoke device/session on web (when implemented) | Desktop loses access to project; reconnect flow | Yes * |
| MAN-PR-05 | Re-pair same project | Unlink and pair again | Idempotent project state; no duplicate bindings | No |

\* Blocking when device revocation is in scope for that release.

---

## D. Manual QA — Commits & uploads

| ID | Case | Steps | Expected | Blocking |
|----|------|--------|----------|----------|
| MAN-CM-01 | Create commit from desktop | Trigger commit with known file set | Success message; server accepts | Yes |
| MAN-CM-02 | Web timeline | Open same project on web | New commit visible with correct label/metadata | Yes |
| MAN-CM-03 | Large file | Commit near configured size limit | Progress + success OR explicit limit error (no silent failure) | Yes |
| MAN-CM-04 | Flaky network | Throttle/drop during upload; retry | Single logical commit after recovery (idempotency) | Yes |
| MAN-CM-05 | Concurrent web + desktop | Create commit from web while desktop has pending | Conflict policy documented behavior; no data loss | No * |

\* Upgrade to blocking when concurrent editing is claimed for the release.

---

## E. Manual QA — OTA updates

| ID | Case | Steps | Expected | Blocking |
|----|------|--------|----------|----------|
| MAN-OT-01 | Older → newer | Install **N-1** build; publish **N** to feed; restart app | Updater offers or applies **N**; About shows **N** | Yes |
| MAN-OT-02 | Same version republish | Republish same semver with new binary | Users on that version **do not** loop-update | Yes |
| MAN-OT-03 | Feed 404 / bad YAML | Point updater to broken URL (staging only) | Graceful error; app usable; support diagnostics | No |
| MAN-OT-04 | Download integrity | Complete OTA; launch | App runs; SmartScreen / signature per org policy | Yes * |

\* Blocking when code signing is required for release.

---

## F. Parity tests (web ↔ desktop)

Aligned with **Identity and data sync contract** in `esi-desktop-contract.md`.

| ID | Case | Steps | Expected | Blocking |
|----|------|--------|----------|----------|
| MAN-PY-01 | User ID | Compare canonical user id from web session API/helper vs desktop token exchange | Identical string | Yes |
| MAN-PY-02 | Project list | Same account: project ids on web vs desktop | Same set (order may differ but ids match) | Yes |
| MAN-PY-03 | Commit content | Desktop commit → open web timeline | Same files/names (and hashes if exposed) | Yes |
| MAN-PY-04 | Activity | After desktop commit, activity summary/counters on web | Includes desktop-origin within agreed SLA (e.g. 60 seconds) | Yes |
| MAN-PY-05 | Ordering | Multiple commits web+desktop | Timeline order matches server-defined ordering rules | Yes |
| MAN-PY-06 | Deletion | Delete/revoke per product rules | Absent on both surfaces after sync | Yes |

---

## G. Crashes, diagnostics & feedback (when shipped)

Spec: `esi-mvp-feedback-usage-and-observability.md`, `esi-desktop-contract.md` (Crash reporting).

| ID | Case | Steps | Expected | Blocking |
|----|------|--------|----------|----------|
| MAN-CR-01 | Forced crash path | Trigger test crash (dev menu) or fault injection | User sees recovery UI; optional **Send report** works; no token in payload | Yes * |
| MAN-CR-02 | Copy diagnostics | Use **Copy** / export | Clipboard or file has version + ids; paths redacted | Yes * |
| MAN-CR-03 | Backend receipt | Submit report; check dashboard or DB | Report stored with `report_id`, correct app version | Yes * |
| MAN-FE-01 | Send feedback | Submit non-crash feedback from desktop | Delivered to configured channel | No |

\* Blocking when crash reporting ships in that release.

---

## H. Security & abuse (sample spot checks)

| ID | Case | Steps | Expected | Blocking |
|----|------|--------|----------|----------|
| MAN-SE-01 | Brute force pairing | Rapid invalid pairing claims | Throttle / lockout per policy | Yes * |
| MAN-SE-02 | Token in logs | Run sign-in; inspect client + server logs | No bearer tokens in plain text | Yes |
| MAN-SE-03 | HTTP downgrade | If desktop allows custom base URL (dev only), try `http://` in prod build | Rejected or impossible in prod | Yes * |

\* Blocking when the feature exists in that release.

---

## I. Release sign-off

| Role | Name | Approve (Y/N) | Date |
|------|------|---------------|------|
| QA | | | |
| Engineering | | | |
| Release owner | | | |

**Comments / waivers:**

---

## Traceability

| This doc | Maps to |
|----------|---------|
| Section A | `esi-desktop-release-gates.md` Gates 1–6 |
| Sections B–F, G | `esi-desktop-contract.md` + `esi-mvp-feedback-usage-and-observability.md` |
| Version / OTA cases | `esi-desktop-operations.md` |

---

## Maintenance

- When routes or flows change, update IDs in place and bump the note at top of file.
- Add new rows rather than rewriting history; keep old IDs stable for dashboards.
