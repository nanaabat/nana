# Esi Paid Beta — $20/mo (source of truth on GitHub)

**Last updated:** June 2026 · **Repo:** [nanaabat/nana](https://github.com/nanaabat/nana)

Use this file when asking about payment, Stripe, or beta access from **any machine** — the work lives here, not only on one laptop.

---

## Decision (locked)

| | |
|---|---|
| Price | **$20 USD / month**, recurring |
| Free tier | **None** |
| Access | Invite code + active paid subscription |
| Stage | Paid beta (pre-revenue, not public launch) |
| Migration | `new/esi/supabase/migrations/20260617120000_paid_beta.sql` **(applied)** |

---

## Read these docs first

| Doc | Path |
|-----|------|
| **Product + legal + analytics spec** | [`ooo/docs/esi-paid-beta-launch.md`](ooo/docs/esi-paid-beta-launch.md) |
| **Stripe + Supabase setup checklist** | [`new/esi/docs/esi-paid-beta-stripe-setup.md`](new/esi/docs/esi-paid-beta-stripe-setup.md) |
| **Rhino connect + Esi gate** | [`ooo/connectors/ooo-for-rhino/docs/ESI-PAID-BETA-CONNECT.md`](ooo/connectors/ooo-for-rhino/docs/ESI-PAID-BETA-CONNECT.md) |
| **OOO ↔ Esi same memory (Time Machine, collab, fork)** | [`ooo/docs/esi-ooo-connect-plan.md`](ooo/docs/esi-ooo-connect-plan.md) |
| Pilot readiness gates | [`ooo/docs/pilot-readiness-tests.md`](ooo/docs/pilot-readiness-tests.md) |
| **esi-test hosted OOO + Time Machine (no localhost)** | [`ooo/docs/esi-test-ooo-hosting-plan.md`](ooo/docs/esi-test-ooo-hosting-plan.md) |
| **Go-live checklist (Vercel + GitHub + Supabase — you vs repo)** | [`new/esi/docs/esi-test-ooo-go-live.md`](new/esi/docs/esi-test-ooo-go-live.md) |

---

## What is implemented (code)

### Esi platform (`new/esi/`)

- Tables: `invite_codes`, `user_subscriptions`, `analytics_events`
- Stripe: Checkout, webhooks, Customer Portal — `lib/billing/stripe.ts`
- API: `/api/billing/*`, `/api/invite/validate`, `/api/analytics/events`, `/api/admin/beta-metrics`
- UI: `/beta` signup, `/billing` subscribe/manage
- OOO session gate: `GET /api/ooo/session` → `ready: false` without active sub
- Env template: `new/esi/.env.example` (Stripe + `ESI_BETA_REQUIRE_SUBSCRIPTION`)

### Rhino connector (`ooo/connectors/ooo-for-rhino/`)

- `EsiPlatformClient.cs` — session check + analytics when `ESI_APP_URL` set
- `OooConnect` blocked without active Esi subscription
- Events: connect, record, land, history panel, `OooReportWrongLand`
- **Beta distribution:** `/get-ooo` → **Set up this PC** (silent install Rhino 7/8 + authorize)
- CI: `.github/workflows/ooo-rhino-plugin-release.yml` → `rhino-beta` release (`rhino7.zip`, `rhino8.zip`)

---

## Setup still needed (ops)

- [ ] Stripe product + $20 price + webhook URL in Dashboard
- [ ] Env vars in Vercel / `.env.local` (`STRIPE_*`, `SUPABASE_SERVICE_ROLE_KEY`)
- [ ] Seed invite codes in Supabase
- [ ] Legal: Beta terms + Privacy updates before first live charge
- [ ] Deploy Esi web after env configured
- [ ] **esi-test Vercel:** `ESI_OOO_CORE_URL`, `ESI_RHINO_PLUGIN_RELEASE_BASE_URL`, `ESI_BETA_REQUIRE_SUBSCRIPTION=1`
- [ ] **Fly.io:** deploy OOO Core (`ooo/scripts/fly-bootstrap.ps1` or CI `ooo-core-fly-deploy.yml` + `FLY_API_TOKEN`)
- [ ] **Rhino plugin release:** push connector → CI publishes `rhino-beta` tag
- [ ] Apply `20260618120000_ooo_connect.sql` on test Supabase

Local dev without paywall: `ESI_BETA_REQUIRE_SUBSCRIPTION=0`

---

## Quick test flow

1. Insert invite: `insert into invite_codes (code, cohort_id) values ('BETA-001', 'cohort-1');`
2. Open `{ESI_APP_URL}/beta?code=BETA-001` → sign in → pay
3. `GET /api/ooo/session` → `ready: true`
4. Rhino: set `ESI_APP_URL` + `ESI_ACCESS_TOKEN` → `OooConnect`

---

## Investor metrics (honest)

Track from Stripe + `analytics_events`: MRR, paying count, month-2 renewal %, activation (paid → connect → first record), `land.wrong_reported` = 0 critical.

Report as **paid beta, small N, invite-only, pre-incorporation**.
