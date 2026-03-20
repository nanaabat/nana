# Esi MVP — Feedback, crashes, and usage (web + desktop)

**Scope:** MVP stage — **no AI** is required to *interpret* behavior. The team still needs a **durable record** of how people use **both** the web app and the desktop app, plus **crash reports** and other **user feedback** so you can learn and prioritize.

**Related:** `esi-desktop-operations.md` (release hygiene, caching, monitoring), `esi-desktop-contract.md` (crash/diagnostics contract), `esi-desktop-shipping-checklist.md`.

---

## 1. Release & distribution reminders (included for one place to scan)

These amplify `esi-desktop-operations.md` (“Further considerations” + “How to make the process better”).

| Topic | Action |
|--------|--------|
| **`latest.yml` / CDN caching** | Short TTL or careful cache rules so clients don’t see stale “no update.” |
| **Installers** | Prefer **immutable** filenames per version; long-cache OK. |
| **SmartScreen / AV** | Support copy; optional **VirusTotal** in CI; vendor submission path for false positives. |
| **Min supported client** | Server + client agree on **too-old** desktop behavior (clear upgrade path). |
| **Enterprise** | Test proxy / SSL inspection scenarios; document limitations. |
| **Artifact archive** | Keep **historical** installers + manifests for support/forensics. |
| **Signing certs** | Calendar for renewal. |
| **Synthetic monitoring** | Scheduled checks on prod **update** + **download** URLs. |
| **Staged rollout** | Optional later: internal → % → 100%. |
| **Supply chain** | Pin Electron; watch CVEs; optional SBOM. |
| **Update failure UX** | Clear errors + retry for disk/permissions/network. |

**Process improvements:** CI job summaries (version, SHA, staging URLs); post-ship adoption + crash spike check 24–48h; postmortems → new tests in `esi-desktop-test-matrix.md`; **named release owner**; rollback = hotfix **N+1**, not in-place file revert.

---

## 2. Goals for MVP observability

1. **Crashes (desktop first):** user can **send a report**; team can **see what happened** (version, stack, context) without guessing.
2. **Feedback loop:** low-friction ways users can **report bugs and ideas** (not only crashes).
3. **Usage understanding:** a **structured record** of key actions on **web and desktop** (same concepts where possible) — reviewed by humans / simple charts — **no ML/AI required** for MVP.
4. **Privacy by design:** opt-in or clearly disclosed collection; minimal PII; retention limits.

---

## 3. Desktop — crash reporting (what to build)

### User experience
- On hard failure or “app stopped responding” path: short message + **Send crash report** (optional) + **Copy diagnostic info** (for support email).
- Explain **what is sent** in plain language (version, OS, error summary — not passwords/files).

### Minimum payload (team can learn from it)
- **App:** SemVer, build id / git SHA, Electron version, channel (staging vs prod).
- **OS:** Windows version, locale, **not** the Windows username in free text if avoidable.
- **Error:** exception name + message + **stack** (main vs renderer — label which).
- **Correlation:** single `report_id` / UUID; optional `session_id` (random, not auth token).
- **Recent context (bounded):** last N lines of **sanitized** app log, or breadcrumbs (see below).
- **Never send:** access tokens, refresh tokens, full URLs with secrets, full file paths with username (redact `C:\Users\*`).

### Breadcrumbs (optional but high value)
- Timestamped coarse events: `sign_in_started`, `project_opened`, `commit_started` — helps answer “what were they doing?”

### Where reports go
- **Option A — managed:** Sentry / similar (crash grouping, release tags, symbolication).
- **Option B — first-party:** `POST /api/feedback/crash` (or `/api/telemetry/crash`) storing JSON in DB or object storage; internal admin view or export to CSV.

### Team workflow
- **Triage:** filter by **release version**; spike after a ship = rollback/hotfix conversation.
- **Symbolication:** keep **private** source maps; upload to your crash backend so stacks are readable.
- **Link to work:** each report type maps to a GitHub issue template field (`report_id`).

### Contract
See **Crash reporting & diagnostics** in `esi-desktop-contract.md`.

---

## 4. Web — errors and feedback

- **Client errors:** same philosophy — optional “Report problem” with version (web deploy id), route, sanitized error (no session cookies in payload).
- **Server:** structured logs with **request / correlation id**; align id with client when user contacts support.
- **In-app feedback:** Settings or footer **Send feedback** → form or `mailto:` with prefilled app surface + version.

---

## 5. User feedback (beyond crashes)

| Channel | MVP use |
|---------|---------|
| **In-app** | “Send feedback” / “Report a bug” with free text + optional email. |
| **Support email** | Single address; template asks for version + surface (web/desktop). |
| **GitHub Issues / Discussions** | Public visibility; good for power users. |
| **Release notes** | Link from app; reduces “what changed?” confusion. |
| **Surveys** | Optional later; keep short. |

**Internal habit:** weekly triage of feedback + crash top issues; attach to roadmap.

---

## 6. Usage understanding (web + desktop, no AI)

**Principle:** One **event vocabulary** where possible; tag every event with **`surface: "web" | "desktop"`** (and app version).

### Example events (tune to real product)
- `app_opened`, `session_started`
- `sign_in_completed`, `sign_in_failed` (reason category only, not password)
- `project_opened`, `project_created`
- `commit_started`, `commit_succeeded`, `commit_failed` (reason category)
- `desktop_pairing_started`, `desktop_pairing_completed` (when applicable)
- `update_check`, `update_downloaded`, `update_applied` (desktop)

### Identity
- **Anonymous:** random `device_install_id` persisted locally (rotatable).
- **Authenticated:** optional `user_id` (your canonical id) **only if** policy allows; never send secrets.

### Storage options (pick one for MVP)
- **Privacy-first analytics** (e.g. Plausible-style aggregates) — great for web; desktop may need custom or dual-write.
- **Product analytics** (Posthog, Amplitude, etc.) — web + desktop SDKs; segment by `surface`.
- **First-party events table** (e.g. Supabase) — full control; you build SQL/dashboards; watch volume and PII.

### How the team uses it (no AI)
- **Weekly review:** top flows, drop-offs, desktop vs web split for key actions.
- **Release comparison:** same week pre/post version for crash rate + key funnel.
- **Documentation:** define the event catalog in this file or a spreadsheet linked from here.

---

## 7. Privacy & consent (MVP minimum)

- **Privacy policy** mentions: crash reports, optional analytics, update checks, what you don’t collect (e.g. file contents, keystrokes).
- **Settings:** toggles for **optional diagnostics** / **usage analytics** where legally required or expected.
- **Retention:** e.g. crash bodies 90 days, aggregates longer — document it.
- **Data subject requests:** who can delete/export if you store `user_id` on events.

---

## 8. Implementation checklist (MVP)

**Desktop**
- [ ] Global **uncaught exception** handlers (main + renderer) → queued crash payload.
- [ ] “Send report” UI + **redaction** pass on paths and tokens.
- [ ] Backend or Sentry project per environment (staging vs prod).
- [ ] **Export logs** for support (Help → Save diagnostic package) — local file, user-controlled.

**Web**
- [ ] Optional client-side error capture to same system or separate web project.
- [ ] Correlation id on API errors surfaced in UI for support.

**Shared**
- [ ] Event schema doc + `surface` + version on every event.
- [ ] Dashboard or SQL notebook the team actually opens once a week.
- [ ] Runbook: “spike in crashes version X.Y.Z → see `esi-desktop-operations.md` recovery.”

---

## 9. What we are *not* doing in MVP (explicit)

- **No AI** on user behavior for product decisions in this doc’s scope — optional later.
- **No** full session replay that captures sensitive UI unless tightly scoped and consented.
- **No** collecting folder/file names from user disk in analytics (only coarse technical signals if needed).
