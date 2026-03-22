# Esi environments — **test** vs **main** (web + desktop)

Use this doc so **everyone uses the same words**: what is “test,” what is “main,” and **nothing public-facing ships from main until test has passed and promotion is approved**.

Desktop release mechanics (OTA, `latest.yml`) stay in `esi-desktop-operations.md`. This file is the **shared promotion model** for **web and desktop**.

---

## 1. Names (use consistently in CI, DNS, and runbooks)

| Name | Meaning | Audience |
|------|---------|----------|
| **test-esi-web** | Pre-production **web** deployment (staging / preview / internal URL) | Team + trusted testers only |
| **main-esi-web** | **Production web** — what the public uses after promotion | End users |
| **test-esi-desktop** | Pre-production **desktop** bundle + update feed (staging path / channel) | QA + internal installs |
| **main-esi-desktop** | **Production desktop** — public download + stable OTA feed | End users |

**Rule:** Features, config, and data for **test** must be **isolatable** from **main** (separate hostnames, Supabase projects, API keys, analytics projects, crash backends — see below).

**Your current Vercel project names (mapping):**
- `test-esi-web` ↔ Vercel project `esi-test`
- `main-esi-web` ↔ Vercel project `esi-main`

### Canonical mapping (GitHub ↔ Vercel)

| Role | Git branch | Vercel project | App URL |
|------|------------|----------------|---------|
| **Staging / test web** | **`staging`** | **`esi-test`** | **`https://esi-test.vercel.app`** |
| **Production web** | **`main`** (or your prod branch) | **`esi-main`** | Your production hostname |

In **Vercel → esi-test → Git**: connect the repo and set **Production Branch** to **`staging`** so pushes to `staging` deploy to **`esi-test.vercel.app`**. Use **`NEXT_PUBLIC_APP_URL=https://esi-test.vercel.app`** (or your final test domain) in that project’s env.

**Esi Desktop:** CI sets **`ESI_WEB_BASE_URL`** from **`TEST_ESI_WEB_BASE_URL`** (test build) or **`MAIN_ESI_WEB_BASE_URL`** (main rebuild). That value is baked into **`esi-web-default.json`** in the installer so runtime has no hardcoded host. The app uses it for APIs, “Open web” in the **default browser** (`/login` or `/dashboard`), profile (`/api/me`), and the updater feed. See **`new/desktop/docs/WEB_BASE_URL.md`**.

**Promotion:** `test-*` → validate → **explicit approval** → deploy/point traffic to `main-*`. Same idea for web and desktop.

---

## 1.5 Before you create `test-esi-web` and `main-esi-web`

Lock these first so the split is clean and not just naming:

- [ ] **DNS + certs:** final hostnames selected (`test` and `main`) with HTTPS working on both.
- [ ] **Supabase separation:** dedicated test project (preferred) or strict isolation plan; no accidental writes from test to prod.
- [ ] **Env var matrix:** one table of required vars per environment; secrets stored in CI/provider, never copied by hand from local.
- [ ] **Auth callback allowlist:** both test and main callback URLs registered (Supabase/provider) to avoid login surprises.
- [ ] **Payments safety:** test web points to sandbox keys/webhooks only; main web points to live keys only.
- [ ] **Analytics/crash separation:** test and main use different DSNs/projects so staging noise never pollutes production metrics.
- [ ] **Data safety rails:** robots/noindex on test, and clear test branding so users do not confuse environments.
- [ ] **Approval ownership:** at least 2 maintainers can approve production CI environment (avoid single-person bottleneck).
- [ ] **Rollback route:** documented “last known good” deploy target and how to revert traffic quickly.
- [ ] **Runbook dry run:** one full rehearsal test → approve → main before first public-heavy launch.

---

## 2. test-esi-web (what to configure)

Typical mapping (adjust to your host: Vercel, Cloudflare, AWS, etc.):

- **Branch or workflow:** e.g. every push to `develop` / `staging` / PR previews → deploy to **test-esi-web**.
- **URL:** `https://test.esi.example` or `https://esi-git-staging-*.vercel.app` — **not** the marketing domain.
- **Environment variables:** `.env.staging` / Vercel “Preview” — **never** production secrets on test unless intentionally mirroring (prefer separate Supabase **test** project).
- **Environment variables (this repo):** create `.env.test.local` and `.env.main.local` (or inject the same `NEXT_PUBLIC_*` vars via CI secrets). The `scripts/build-web.mjs --env <test|main>` script will load the correct file and build a **different** bundle for each environment.
- **Supabase separation:** **separate Supabase projects is best** (recommended for MVP → scale).
- **Supabase strict isolation (when acceptable):** only if you can guarantee test never runs destructive migrations or production-affecting seed scripts (more risk, more discipline).
- **Feature flags:** can enable in-progress features on test only.

### If your host is Vercel (recommended for free tier)

**Create two Vercel projects**:

- `esi-test` (this serves `test-esi-web`)
- `esi-main` (this serves `main-esi-web`)

Then for each Vercel project:

1. **Build Command**
   - In `esi-test`: `node scripts/build-web.mjs --env test`
   - In `esi-main`: `node scripts/build-web.mjs --env main`
2. **Environment Variables (Build-time)**
   - For `esi-test` set:
     - `NEXT_PUBLIC_APP_URL` = the `test-esi-web` URL you will use
     - `NEXT_PUBLIC_SUPABASE_URL` = test Supabase project URL
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = test Supabase anon key
   - For `esi-main` set the same three vars but with **main** Supabase values + main URL.
   - **Build command note:** `node scripts/build-web.mjs --env test` automatically sets **`NEXT_PUBLIC_ESI_SITE_TIER=test`** so the **Windows download** page shows a clear **test-site banner** (x64 vs ia32). `--env main` sets `main`. You can override `NEXT_PUBLIC_ESI_SITE_TIER` in Vercel if you use `next build` without that script.
   - **Server-only (optional):** `ESI_DESKTOP_WINDOWS_IA32_DOWNLOAD_URL` = full HTTPS URL to the **ia32** installer if you host it separately — the download page then shows a second button for 32-bit Windows only.
3. **Deploy triggers**
   - Deploy to `esi-test` from a **test branch** (example: `staging`).
   - Deploy to `esi-main` only from **`main`** branch.

This makes it impossible for `test-esi-web` and `main-esi-web` to be the “same build” as long as their env vars differ (which they will).

**Gates before promoting to main-esi-web**

- [ ] Automated tests + build green on the **exact commit** you will promote.
- [ ] Smoke on **test URL**: auth, core flows, API routes you rely on.
- [ ] Migrations applied to **main** Supabase (or migration order documented) **before** or **with** web deploy — rehearsed on test DB first.
- [ ] **Manual approval** in CI (e.g. GitHub Environment `production`) for the job that deploys **main-esi-web**.
- [ ] Use CI Environments named exactly `test-esi-web` and `main-esi-web` so approvals are consistent across repos (`.github/workflows/esi-web-deploy-test-and-main.yml` is a template).

Local build sanity:
- `node scripts/build-web.mjs --env test` should inline `NEXT_PUBLIC_*` from `.env.test.local`.
- `node scripts/build-web.mjs --env main` should inline `NEXT_PUBLIC_*` from `.env.main.local`.

---

## 3. main-esi-web (production)

- **URL:** canonical public domain(s).
- **Deploy:** only from approved pipeline (tag, `main` merge + environment gate, or “promote preview” after checklist).
- **Config:** production Supabase, production Stripe/billing keys, production analytics DSNs.
- **Post-deploy:** synthetic check (homepage, login, one API), error dashboard glance (`esi-mvp-feedback-usage-and-observability.md`).

---

## 4. test-esi-desktop vs main-esi-desktop (aligned with existing docs)

- **test-esi-desktop:** staging folder or hostname for `latest.yml` + installer + blockmap; desktop **test** builds point their updater at this feed only.
- **main-esi-desktop:** public download + stable OTA; semver **only** moves forward here.

Details: `esi-desktop-operations.md` — **Staging vs production**, **Publishing to the web**, **Version naming**.

**Alignment:** When you validate a **web** release against **test-esi-web**, validate **desktop** (if shipping) against **test-esi-desktop** with the **same policy intent** — then promote **both** to main only after approval (same release train or separate, but naming stays parallel).

---

## 5. Single release train (optional)

For a coordinated ship:

1. Deploy **test-esi-web** + publish **test-esi-desktop** bundle (same sprint / RC).
2. Run **web** QA + **desktop** QA (`esi-desktop-test-matrix.md` subset).
3. One **approval** step.
4. Promote **main-esi-web** + **main-esi-desktop** (atomic as your infra allows).

If web ships without desktop, still use **test-esi-web** → **main-esi-web** the same way.

---

## 6. What to make clear **before** large-scale public usage (~2M users)

Not all are day-one blockers; treat as a **readiness backlog** you burn down before or as you grow.

### Security & abuse
- **Rate limiting** on auth, APIs, uploads; **bot** and credential-stuffing awareness.
- **WAF / DDoS** at edge (Cloudflare, Vercel Enterprise, etc.) if exposure is high.
- **Secrets:** rotation plan, least-privilege DB roles, no secrets in client bundles.
- **Dependency & CVE** process for Next.js / Node / Electron.
- **Security headers**, CSP refinement, **Subresource Integrity** where applicable.

### Reliability & scale
- **Load testing** critical paths (sign-in, project list, hot APIs) before big launches.
- **Database:** connection pooling (PgBouncer), indexes, slow-query monitoring; Supabase plan limits and **read replicas** if needed.
- **Storage** egress and object limits (files/previews).
- **Job queues / background work** if you add them — don’t block the request thread for heavy work.
- **Idempotency** on writes (payments, commits) under retries.

### Operations
- **Incident response:** on-call rotation or pager, **runbooks**, **status page** for outages.
- **Backups & RPO/RTO:** Supabase backup policy; tested restore drill.
- **Synthetic monitoring** + alerts (web + desktop update URLs per `esi-desktop-operations.md`).
- **Cost alerts** on cloud bills (surprise traffic spikes).

### Product & compliance
- **Privacy policy / ToS** aligned with actual data flows (web + desktop + analytics + crashes).
- **Regional / data residency** if you have EU or other jurisdictional users.
- **Support volume:** in-app version + **surface** (web/desktop) in every report (`esi-mvp-feedback-usage-and-observability.md`).

### Engineering hygiene
- **Feature flags** for risky changes; ability to **disable** a feature without full redeploy where possible.
- **Gradual rollout** (optional): internal → % → 100% for web (host feature) or desktop (channel).
- **Documentation:** this file + `esi-desktop-shipping-checklist.md` + web deploy checklist (below) are **the** source of truth for environment names.

---

## 7. Web promote-to-main checklist (minimal)

Copy per release:

| Item | OK |
|------|-----|
| Commit SHA matches what was tested on **test-esi-web** | ☐ |
| Migrations reviewed; applied or queued for prod | ☐ |
| Env vars for **main-esi-web** verified (no test URLs left) | ☐ |
| Approver recorded (name + date) | ☐ |
| Post-deploy smoke on **main-esi-web** | ☐ |

---

## 9. “Apple-style” two-gate release (best of both worlds)

To match your requirement (“test deploy always first, production only after approval”), use two independent gates:

1. **GitHub approval gate (code gate):** block merges into `main` unless PR reviews/required checks pass.
2. **Vercel environment approval gate (release gate):** require manual approval before Vercel completes deployments to the **Production** environment for `esi-main`.

When both are enabled:
- CI + test deployments remain fast and automatic.
- Human approval is required for the actual production release.

## 8. Related docs

| Topic | Doc |
|--------|-----|
| Desktop OTA, staging feeds, semver | `esi-desktop-operations.md` |
| Desktop pre-flight | `esi-desktop-shipping-checklist.md` |
| CI gates (desktop artifacts) | `esi-desktop-release-gates.md` |
| Crashes / feedback / analytics | `esi-mvp-feedback-usage-and-observability.md` |
| Supabase setup | `esi-supabase-setup.md` |

---

## Change control

When you rename hosts or add a third environment (e.g. `sandbox`), **update this file first** so runbooks and CI stay aligned.
