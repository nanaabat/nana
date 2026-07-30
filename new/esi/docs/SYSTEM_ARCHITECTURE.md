# ESI system architecture - release train, rings, parity, security

Canonical operating model for ESI web, OOO/Echo Core, and growth surfaces. Companion docs: [`RELEASE_STAGES.md`](RELEASE_STAGES.md), [`PROMOTE_TO_ESI_MAIN.md`](PROMOTE_TO_ESI_MAIN.md), [`esi-environments-test-vs-main.md`](esi-environments-test-vs-main.md), [`ADMIN_OS.md`](ADMIN_OS.md).

---

## Surfaces

| Surface | Role |
|---------|------|
| **ESI web** (`new/esi`) | Marketing, auth, Admin OS, beta/growth, product pages, sync clients |
| **OOO / Echo Core** (`ooo/`) | Engine, plugins (Rhino/Revit/Illustrator), history sync, Mist/ORWD tokens |
| **Desktop / plugins** | Host installers; versioned against EchoSetup |
| **Growth / social** | Careers, beta join, contact-sales, OG/share metadata (same release train) |

Link previews: `lib/seo/site-metadata.ts` (`buildPageMetadata`). Main/promote smoke: `scripts/smoke-growth-metadata.mjs` (asserts OG/Twitter tags; never posts to social networks).

**“Models”** means both product pages (Echo / Orwrd / Inum / Mist) **and** OOO/Echo engine work. Prefer feature rings for user-visible model surfaces.

---

## Hosts (do not cross-wire)

| Host | Updated when | Backends | Audience |
|------|--------------|----------|----------|
| **esi-test** / `m7k9n2.tryesi.com` | Push to `staging` | Test Supabase · `ooo-esi-test.onrender.com` | Team |
| **p4x2q8.tryesi.com** | Merge/push to `main` | Prod Supabase · `ooo-esi-main.onrender.com` | Admins (edge gate) |
| **tryesi.com** / `www` | GitHub **Promote** only | Same as p4x2q8 | Public |

Hard rules:

- **p4x2q8 ≠ tryesi.com.** Live on admin preview does not mean live for the public.
- Only [`.github/workflows/esi-promote-to-production.yml`](../../../.github/workflows/esi-promote-to-production.yml) may alias `tryesi.com`. Main deploy must never do that.
- **esi-test web → ooo-esi-test**; **p4x2q8 + tryesi → ooo-esi-main**. Never point prod web at test Core or vice versa.
- **Primary OOO hosts (Render):** `https://ooo-esi-test.onrender.com` (test) and `https://ooo-esi-main.onrender.com` (main/prod). Constants: `lib/config/ooo-hosts.ts`. Fly is secondary (manual workflow only).
- Test and prod share **code + schema shape + env key matrix**, not production data.
- **Features that will hit tryesi.com must pass through `staging` / esi-test first.** Push to `main` auto fast-forwards `staging` when safe. Promote fails if `staging` does not contain `main` (`npm run release:train-check`).

---

## Release train

```mermaid
flowchart LR
  branch[Branch] --> pr[PR_CI]
  pr --> staging[Merge_staging_esi_test]
  staging --> qa[QA_on_esi_test]
  qa --> main[Merge_main_p4x2q8]
  main --> migrate[Prod_migrations_if_needed]
  migrate --> promote[GitHub_Promote_tryesi]
  promote --> rings[Widen_feature_rings]
```

1. Branch from current `staging` (or `main` for docs-only / hotfixes that immediately merge back).
2. Wrap new user-visible work in a **feature key** (default `staff` or `off` on prod).
3. PR CI must pass: typecheck, Vitest, migration filename hygiene ([`esi-pr-checks.yml`](../../../.github/workflows/esi-pr-checks.yml)). Lint may be advisory until flat-config is fixed.
4. Merge → `staging` → QA on esi-test.
5. Merge → `main` → verify on p4x2q8.
6. Apply **prod** Supabase migrations manually when required (promote requires confirmation).
7. Release owner runs **Promote to tryesi.com**.
8. Widen audience in Admin → Products (rings / geo / grants). No second promote unless code changed.

**Hotfix on `main`:** merge `main` back into `staging` immediately so test does not drift (auto FF via `esi-sync-staging-from-main.yml` when safe).

**Promote ≠ rings.** Promote moves the whole site build. Rings control who sees each feature on that build.

### Ops To-do station

Admin → Operations → To-do station aggregates:

- Stored `esi_ops_todos` (manual / agent)
- Projected calendar meetings + open prep (`beta_intro_bookings` / `beta_booking_prep`)
- Open Issue Care rows (unless already linked)

Dated stored todos sync to the calendar as `ops_block` bookings. Product stage work uses **three host rows** (`esi_test`, `p4x2q8`, `tryesi`) under `mvp_today` / `stage_beta` / `stage_final`. Company targets (funding, monthly income, customers) and **current stage** live in `esi_ops_company_targets`. See `.cursor/rules/ops-mvp-todos.mdc`. Never use em dashes in UI copy (`.cursor/rules/no-em-dashes.mdc`).

---

## Feature rings + Release Travel

| Dimension | Values | Source |
|-----------|--------|--------|
| Enabled | kill switch | `feature_flags.enabled` |
| Ring | `off` → `staff` → `allowlist` → `beta` → `public` | `feature_flags.default_ring` |
| Email grants | named testers | `feature_flag_grants` |
| Geo | ISO countries / continents | `feature_flags.countries` / `continents` (empty = worldwide) |

Evaluation: enabled → ring → geo. Geo uses best-effort IP (`x-vercel-ip-country`); fine for gradual rollout, not legal geo-blocking.

Server helper: `isFeatureEnabled(key, { email, country })` in `lib/features/flags.ts`.

Admin: **Products** console: rings, grants, geo, and **Release Travel** stages:

`started` → `on_test` (esi-test) → `on_beta` (p4x2q8) → `rings_configured` → `on_prod` (tryesi.com)

Travel marks are operator signals in v1; they do not run Promote.

---

## Migrations & env parity

| Tier | Migrations | Env sync |
|------|------------|----------|
| esi-test | Auto-apply on staging deploy when `ESI_TEST_SUPABASE_DB_URL` is set; fail closed if migration files change and URL missing | Hard-fail sync |
| p4x2q8 / tryesi | Manual prod apply; promote checkbox `prod_migrations_applied=true` | Hard-fail sync + esi-test↔p4x2q8 parity gate |

Never clone production data into test. Same migration filenames and ordering on both projects.

---

## Security / PII

- Prefer **service_role** for privileged reads/writes; revoke broad `anon` / `authenticated` access to PII tables.
- Admin consoles gate on **capabilities** (`esi_team_admins`), not only “is signed in.”
- Feature rings are **not** a substitute for authz on money, HR, or PII APIs.
- Do not log emails, tokens, or session secrets in client bundles or public CI logs.
- Submit / mail paths: follow existing no-await-mail and rate-limit patterns.

---

## Admin capabilities vs feature rings

| Layer | Controls | Mechanism |
|-------|----------|-----------|
| Admin capabilities | Who operates internal consoles | `team-access` / consoles |
| Feature rings | Who sees product features on the site | `feature_flags` + grants + geo |

Field owners QA their surface on esi-test; only release owners promote tryesi.com. Console access ≠ ring grant ≠ promote rights.

---

## CI / CD map

| Workflow | Purpose |
|----------|---------|
| `esi-pr-checks.yml` | PR hard-fail: typecheck, tests, migration names |
| `ooo-pr-checks.yml` | PR hard-fail on `ooo/**`: `cargo check` + `cargo test` |
| Staging / esi-test deploy | Env sync hard-fail; migrations when configured |
| Main / esi-main deploy | Env sync + parity hard-fail; aliases p4x2q8 path only; growth OG smoke |
| `esi-promote-to-production.yml` | Manual: staging-contains-main + parity → alias tryesi.com → smoke |
| `esi-sync-staging-from-main.yml` | On push to `main`: fast-forward `staging` when safe (keeps esi-test current) |
| `ooo-core-render-deploy.yml` | OOO Core deploy (Render): health gate, auto-rollback, Phase B durable disk |

Primary OOO hosts are **Render** (`lib/config/ooo-hosts.ts`). Validate on **ooo-esi-test** before rolling **ooo-esi-main**. Deploy workflow refuses main when test `/health` is red, rolls back a bad live deploy, and keeps each Core on Starter + `/data` disk (`durable_single`). Multi-instance HA waits on shared storage (Phase B2). Fly deploy is secondary (manual workflow only).

---

## What we will not do

- Alias tryesi.com from automatic main deploy
- Point test web at ooo-esi-main (or prod web at ooo-esi-test)
- Auto-apply migrations to production
- Treat LaunchDarkly / third-party flag SaaS as required
- Auto-post to social from CI
- Leave long-lived unpushed staging tips on one laptop: recover via branch/tag and push
