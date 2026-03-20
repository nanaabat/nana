# Esi Desktop Contract (v3)

Defines desktop <-> web integration requirements when desktop is reintroduced.

## Required routes (when enabled)
- `POST /api/desktop/auth/start`
- `POST /api/desktop/auth/exchange`
- `POST /api/desktop/auth/finalize`
- `POST /api/desktop/pairing/claim`
- `GET /api/desktop/info`
- `GET /api/desktop/download/windows`
- `GET /api/desktop/updates/windows/[...asset]`

## Behavioral contract
- Sign-in must complete via browser handoff and return to desktop reliably.
- Commits from desktop must produce the same project-state model as web commits.
- Project updates must remain consistent between web and desktop views.
- Version displayed in desktop/web must match published `latest.yml` release.

## Client requirements
- Use Electron main-process `net.fetch` for IPC-backed HTTP on Windows.
- Keep auth handoff and pairing explicit; no hidden state transitions.
- Persist tokens securely and handle expiration/re-auth cleanly.
- Treat upload/commit failures as recoverable with clear user feedback.

## Release contract
- Any desktop change, even small, must ship as a higher semver.
- Desktop updater relies on `latest.yml` + installer + blockmap parity.
- Download route and update route must resolve the same released version.

## Security baseline (must-have)
- **Auth handoff security:** short-lived one-time exchange keys, replay protection, strict expiry.
- **Token handling:** encrypted storage at rest, memory clearing on sign-out, no token logging.
- **Transport security:** HTTPS-only endpoints; reject insecure origins in production.
- **Update integrity:** validate published artifact hashes from `latest.yml`; signed binaries preferred.
- **Least privilege:** desktop only accesses routes and filesystem scopes required for its features.
- **Rate limiting & abuse controls:** auth start/exchange/pairing routes protected from brute force.
- **Auditability:** auth/pairing/commit events have server-side logs with correlation IDs.

## Often-missed desktop capabilities to design early
- **Conflict behavior:** what happens when web and desktop update same project concurrently.
- **Large file strategy:** chunking/retries/timeouts and user progress feedback.
- **Offline mode expectations:** queue/retry policy vs explicit “online required”.
- **Crash recovery:** resume incomplete uploads/commits safely.
- **Support diagnostics:** exportable logs and version/build metadata in app.
- **Device lifecycle:** trusted-device list, revocation flow, and stale-device cleanup.
- **Data privacy:** define what telemetry is collected and how users opt out.

## Crash reporting & diagnostics (when desktop ships)
- **User-initiated or opt-in automatic:** after a fatal error, offer **Send crash report** and **Copy diagnostics**; explain what is included.
- **Payload (minimum):** app SemVer, build/git id, Electron version, OS version/locale, exception type/message/**stack**, correlation `report_id`, optional bounded sanitized log tail or breadcrumbs — **no** auth tokens, secrets, or raw paths with usernames (redact).
- **Transport:** HTTPS to a dedicated endpoint or a managed crash backend (e.g. Sentry); staging and production **separate** projects or DSNs.
- **Symbolication:** source maps uploaded to the crash backend; maps **not** shipped to end users in a recoverable way.
- **Support path:** Help → **Export logs** (user saves a local bundle) for cases where upload fails or user prefers email support.
- **Team use:** triage by **release version**; spike after a deploy triggers release playbook (`esi-desktop-operations.md`).

Full product + privacy + web parity: `esi-mvp-feedback-usage-and-observability.md`.

## Identity and data sync contract (must always hold)
- **User identity parity:** desktop authenticated identity must resolve to the same canonical user id as web.
- **Project visibility parity:** project list and access rights must match for the same user across web and desktop.
- **Commit parity:** any desktop-created commit/state appears in web timeline for that project with same metadata.
- **Activity parity:** desktop-origin commits must be counted in the same activity metrics used by web.
- **Idempotency:** retries from desktop must not create duplicate commits for the same operation id.
- **Ordering consistency:** timeline ordering rules must be identical regardless of commit origin (web vs desktop).
- **Deletion/revocation consistency:** revoked sessions/devices lose access immediately on desktop and web.

## Sync correctness checklist
- Validate same `user_id` from web session and desktop token exchange path.
- Validate same project count/IDs returned by web and desktop API calls.
- Validate desktop commit appears in web timeline without manual refresh hacks.
- Validate activity summary reflects desktop commit within expected latency window.
- Validate duplicate-submit prevention on flaky network retries.
