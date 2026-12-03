# nana

Private monorepo for **Doud**, **Esi**, and **OOO**.

Doud is the product people install and talk to. Esi is the hosted platform behind it: accounts, vaults, the design time machine, billing, and admin. OOO is the memory engine. It stores how a design evolved (geometry, decisions, and the path between them) so a person can rewind, branch, and land on an exact earlier moment. Connectors bring that memory into the CAD and design apps people already use.

The public site describes it this way: talk, sketch, and build in the apps you already use. Rewind a mistake. Fast-forward an idea. Nothing is lost.

## Key features

- **Design time machine.** Vaults keep a chronicle of a project. Seals are landable moments. You can scrub history, branch, and restore a configuration instead of digging through files.
- **Doud in host apps.** One connector install (Rhino, Revit, Illustrator). Models (Echo, ORWD, Mist, Inum, Trace) show up from entitlements. Ordinary modeling stays local-first. The canvas does not wait on the network.
- **Esi web.** Next.js app for the marketing site, sign-in, studio and chronicle, projects, GOS (geometry object store), II.I lines, careers, enterprise, and the admin OS (feature rings, ops todos, billing).
- **Desk.** Windows Electron app in `new/esi/new/desktop`. Same account as the web app. Pair a project and commit from disk. `new/desktop` is an earlier Electron client.
- **II.I Phone.** Capacitor shell (iOS and Android) in `new/esi/new/phone`.
- **OOO Core.** Rust HTTP service: append-only records, a content-addressed geometry pool, identity resolution, and replay into a configuration.
- **CLIs.** `ooo` writes a local vault anchor (`.ooo/config.json`). `gos` seals and restores CAD sheets from a vault folder.
- **Paid access.** Stripe checkout, webhooks, and the customer portal. Invite and subscription gates live on the Esi session. Product terms are in [`PAYMENT-BETA.md`](PAYMENT-BETA.md).

## Architecture

```
Host apps (Rhino, Revit, Illustrator) via Doud
Desk (Windows) · II.I Phone · ooo / gos CLIs
        │
        ▼
Esi web (Next.js)          accounts, vaults, chronicle, billing, admin
        │
        ├── GoTrue auth + Postgres (Supabase-compatible API on AWS)
        ├── Object store (S3, with a Supabase rollback mode)
        ├── Stripe
        ▼
OOO Core (Rust)            record log, geometry pool, replay, HTTP API
```

Three OOO layers sit under that API:

| Layer | What it holds |
| --- | --- |
| Geometric substrate | Scene graph, content-addressed geometry, NodeId ↔ host identity |
| Temporal layer | Append-only records, timelines, replay. History moves forward. Rollback writes a new record. |
| Cognition layer | Intent, decisions, and search over that history |

Rust crates match those jobs: `ooo-types` (domain types), `ooo-store` (record log, pool, identity), `ooo-replay` (configuration replay), `ooo-api` (HTTP), `ooo-cli` (local tool and server), `ooo-viz` (wireframe HTML preview).

**Esi code direction.** Routes in `app/` compose pages and thin API handlers. UI lives in `components/`. Business logic lives in `lib/`. Environment variables are read in `config/env.ts`. `lib/` does not import from `app/` or `components/`.

**Hosts.** Code promotes on a train. `staging` deploys esi-test (`m7k9n2`). `main` deploys the admin preview (`p4x2q8`). `tryesi.com` moves only when the Promote workflow aliases it. Test web talks to `ooo-esi-test`. Main and production web talk to `ooo-esi-main`. The legacy Vercel project named `nana` is skipped on purpose (`vercel.json`).

Canonical write-ups: [`ooo/docs/architecture.md`](ooo/docs/architecture.md), [`ooo/README.md`](ooo/README.md), [`new/esi/docs/SYSTEM_ARCHITECTURE.md`](new/esi/docs/SYSTEM_ARCHITECTURE.md), [`new/esi/docs/ooo/README.md`](new/esi/docs/ooo/README.md).

## Project structure

```
nana/
├── new/esi/                 Esi web (Next.js). Its own npm project.
│   ├── app/                 Routes, pages, route handlers
│   ├── components/          UI
│   ├── lib/                 Auth, vaults, OOO session, billing, storage
│   ├── config/env.ts        Environment variable access
│   ├── packages/ooo-cli/    Local vault anchor CLI
│   ├── packages/gos-cli/    Geometry object store CLI
│   ├── new/desktop/         Desk, the Windows Electron app
│   ├── new/phone/           II.I Phone (Capacitor)
│   ├── supabase/migrations/ SQL migrations
│   └── docs/                Platform docs (release train, OOO vocabulary)
├── new/desktop/             Earlier Electron + Vite desktop client
├── ooo/                     OOO engine contract and Rust workspace
│   ├── crates/              ooo-types, store, replay, api, cli, viz
│   ├── connectors/          Doud for Rhino, Revit, Adobe
│   ├── docs/                Vision, protocol, ADRs, MVP gates
│   ├── schemas/             JSON Schema
│   └── proto/               Protobuf / gRPC
├── packages/ui/             Small shared React button package (`@/ui`)
├── packages/utils/          Placeholder README only
├── apps/                    Older static prototypes (not the Next app)
├── hardware/                Git LFS pointer in this checkout
├── scripts/                 Windows helpers that mirror a Desktop ooo folder
├── docs/roadmap.md          Stub
└── package.json             Root Turbo scripts (see Scripts)
```

`pnpm-workspace.yaml` includes `apps/*` and `packages/*`. The only workspace package with a `package.json` is `packages/ui`. **Esi is not in that workspace.** Install and run it from `new/esi`.

`apps/esi` and `apps/esi-prototype` are earlier static HTML/JS prototypes. `apps/aba` and `apps/eface` are the same kind of leftover. The running product is `new/esi`.

## Setup and run

Verified on this tree with Node v22.23.5, npm 10.9.9, and pnpm 9.15.9. Esi declares `engines.node` of `22.x`. OOO's `rust-toolchain.toml` selects stable Rust. This machine resolved that to 1.100.1. The workspace `rust-version` is 1.85, so an older default toolchain (1.83 outside `ooo/`) is not enough. Run Cargo from `ooo/` so rustup follows the toolchain file.

No environment file is required to boot the website or Core. Sign-in, Stripe, S3, and hosted plugin downloads stay inactive until you set the names in the next section.

### Esi web

```bash
cd new/esi
npm ci
npm run dev
```

Dev server: [http://localhost:3000](http://localhost:3000). `npm ci` installed 505 packages from `package-lock.json`. Next.js 16.1.6 (Turbopack) was ready in about a second. These routes returned **200** with no `.env.local`: `/`, `/meet-doud`, `/ooo`, `/login`, `/careers`, `/waitlist`. `/` rendered the Doud landing (title `Doud`). `/pricing` redirects to `/waitlist`. `/download` redirects to `/`.

Unsigned engine calls also succeeded:

- `GET /api/ooo/session` → 200, `ready: true`, bundle label `OOO MVP 1`, `ooo_endpoint` `http://127.0.0.1:8080`
- `GET /api/ooo/engine-manifest` → 200

One unit file was run and passed (Vitest 4.1.1, 7 tests):

```bash
cd new/esi
npx vitest run tests/unit/schema-compat.test.ts
```

`npm run build`, `npm run lint`, `npm run typecheck`, and the full `npm test` suite were not run.

For a real sign-in, copy `new/esi/.env.example` to `new/esi/.env.local`, set the auth names below, allow `http://localhost:3000/auth/callback` on the GoTrue host, and restart `npm run dev`. Detail: [`new/esi/docs/ooo-local-login-test.md`](new/esi/docs/ooo-local-login-test.md).

### OOO Core

```bash
cd ooo
cargo run -p ooo-cli -- serve --port 8080
```

That compile finished and the process listened on port 8080. `GET http://127.0.0.1:8080/health` returned **200** with `"status": "ok"` and `"version": "0.1.0"`. With no `OOO_HA_PROFILE`, the profile in that response was `ephemeral`. Data defaults to `.ooo-data` in the working directory (`--data-dir` or `OOO_DATA_DIR` overrides it). The workspace test suite was not run. Point Esi at this process with `ESI_OOO_CORE_URL=http://127.0.0.1:8080` when you want the site to use the local engine. Hosted tiers use the AWS hosts in `new/esi/lib/config/ooo-hosts.ts`.

Rhino, Revit, and Illustrator connectors build on their host machines. They were not compiled here. Start with [`ooo/connectors/ooo-for-rhino/README.md`](ooo/connectors/ooo-for-rhino/README.md).

### Shared UI package

```bash
pnpm install --frozen-lockfile
pnpm --filter "./packages/ui" run build
```

Both commands succeeded. `tsc` wrote `packages/ui/dist`.

### Not started here

Desk (`new/esi/new/desktop`) and the older client (`new/desktop`) are Windows Electron apps. II.I Phone needs Xcode or the Android SDK. Those commands are listed below and were not executed.

## Scripts

### Root (`package.json`)

| Script | What happens |
| --- | --- |
| `pnpm dev` | `turbo run dev --parallel` |
| `pnpm build` | `turbo run build` |
| `pnpm lint` | `turbo run lint` |
| `pnpm test` | `turbo run test` |

**These four fail today.** Installed Turbo is 2.5.6, and `turbo.json` still uses the pre-2.0 `pipeline` key. Turbo stops and asks for `tasks`. This was run for `build`, `lint`, and `test`. `dev` uses the same config. Until that file is updated, build the UI package with the filter command above, and run Esi from `new/esi`.

`packages/ui` also has `dev` (`tsc -w`), `lint`, and `test`. The last two print `skip`.

Windows helpers in `scripts/` (`watch-desktop-ooo.ps1`, `sync-ooo-from-desktop.ps1`, `push-ooo.ps1`) mirror a Desktop `ooo` folder into this repo and push it. They were not run on Linux.

### Esi web (`new/esi/package.json`)

| Script | Purpose |
| --- | --- |
| `dev` | Next.js on port 3000. Verified. |
| `dev:alt` | Next.js on port 3001 |
| `build` / `start` | Production build and server |
| `lint` | ESLint |
| `typecheck` | `tsc --noEmit` against `tsconfig.typecheck.json` |
| `test` / `test:watch` | Vitest. One file verified, not the full suite. |
| `test:studio` | Vault and studio unit subset |
| `migrations:pending` / `migrations:names` | Supabase migration hygiene |
| `guardrails:chronicle` | Chronicle schema fallbacks plus a unit file |
| `guardrails:modeling-lag` | Modeling path must not wait on the network |
| `guardrails:no-mist-autoland` | Mist must not auto-land |
| `guardrails:rsc-cookies` | No cookie writes from RSC |
| `echo:smoke` | Echo host smoke |
| `smoke:contact-sales` / `smoke:booking` / `smoke:growth-metadata` / `smoke:studio-chronicle` | Route smokes |
| `promote:check` / `release:train-check` | Promote parity and staging-contains-main |
| `preview:neo` / `preview:desktop` / `preview:studio` | Local preview openers |
| `desktop:preflight` and `:test` / `:main` | Desktop release preflight |
| `test:desktop` | Desk smoke script |
| `env:main-checklist` | Prints the esi-main env checklist |
| `generate:beta-invites` | Invite code generator |

Ops scripts that push secrets or call hosted accounts (`secrets:push-main`, `stripe:webhook-setup`, `ooo:setup-main`, `promote:tryesi`, `release:setup`) are in the same `package.json`. Run those only when you intend to change a live environment.

CI for the web app is `.github/workflows/esi-pr-checks.yml` (typecheck, tests, migration names). OOO PRs use `.github/workflows/ooo-pr-checks.yml`.

### Desk, phone, and CLIs

Desk (`new/esi/new/desktop`): `dev`, `build:win`, `build:win:x64`, `build:win:ia32`, `release:win:prepare`, `test:smoke`.

Earlier desktop (`new/desktop`): `dev`, `build`, `dist:win`, `lint`, `verify:release`.

Phone (`new/esi/new/phone`): `test:smoke`, `cap:sync`, `build:android`, `build:ios`, `android`, `ios`.

From `new/esi`:

```bash
node packages/ooo-cli/bin/ooo.js help
node packages/gos-cli/bin/gos.js
```

## Environment variables

Names only. Put values in `new/esi/.env.local` (gitignored) or in the host's secret store. Templates: `new/esi/.env.example`, `.env.test.local.example`, `.env.main.local.example`. The app reads most of these through `new/esi/config/env.ts`.

Nothing below is required for the local boot verified above.

### Sign-in

`NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GOTRUE_JWT_SECRET`, `JWT_SECRET` (fallback for the ticket secret).

### OOO Core link

`ESI_OOO_CORE_URL`, `NEXT_PUBLIC_ESI_OOO_CORE_URL`, `OOO_CORE_AUTH_SECRET`, `ESI_OOO_ENABLED_MODULES`, `ESI_OOO_BUNDLE_HINT`, `ESI_OOO_PRODUCT_SKUS`.

Core process: `OOO_DATA_DIR`, `OOO_HA_PROFILE`, `OOO_REQUIRE_DISK_WRITABLE`.

Plugin zip bases: `ESI_RHINO_PLUGIN_RELEASE_BASE_URL`, `ESI_RHINO_PLUGIN_RELEASE_AUTH_TOKEN`, `ESI_REVIT_PLUGIN_RELEASE_BASE_URL`, `ESI_REVIT_PLUGIN_RELEASE_AUTH_TOKEN`, `ESI_ILLUSTRATOR_PLUGIN_RELEASE_BASE_URL`, `ESI_ILLUSTRATOR_PLUGIN_RELEASE_AUTH_TOKEN`.

### Billing and beta

`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_PRO_BETA_MONTHLY`, `STRIPE_PRICE_PRO_PLUS_MONTHLY`, `STRIPE_PRICE_PLUS_MONTHLY`, `STRIPE_PRICE_BETA_MONTHLY`, `STRIPE_PRICE_BETA_YEARLY`, `STRIPE_PRICE_GOS_MONTHLY`, `ESI_PRICE_BUFFER_PERCENT`, `ESI_BETA_REQUIRE_SUBSCRIPTION`, `ESI_BETA_COMPLIMENTARY_CODES`, `ESI_BETA_INVITE_COHORT`, `ESI_ADMIN_EMAILS`, `ESI_FEATURE_RELEASE_OWNERS`, `ESI_LAST_TRYESI_PROMOTE_AT`.

### Mail, scheduling, chat

`ESI_RESEND_API_KEY`, `ESI_EMAIL_FROM`, `ESI_BETA_SCHEDULER_HOSTS`, `ESI_BETA_SCHEDULER_TIMEZONE`, `ESI_BETA_SCHEDULER_SLOT_MINUTES`, `ESI_BETA_SCHEDULER_START_HOUR`, `ESI_BETA_SCHEDULER_END_HOUR`, `ESI_BETA_SCHEDULER_DAYS`, `ESI_BETA_SCHEDULER_HORIZON_DAYS`, `ESI_BETA_SCHEDULER_MAX_SLOTS`, `ESI_BETA_SLOT_HOLD_MINUTES`, `ESI_BETA_CALENDAR_SECRET`, `ESI_CAREERS_INTERVIEW_1_MINUTES`, `ESI_CAREERS_INTERVIEW_LATER_MINUTES`, `ESI_CHAT_WHATSAPP_E164`, `ESI_CHAT_SMS_E164`, `ESI_CHAT_VIDEO_MEET_URL`, `ESI_TWILIO_ACCOUNT_SID`, `ESI_TWILIO_AUTH_TOKEN`, `ESI_TWILIO_FROM_NUMBER`, `ESI_CRON_SECRET`, `CRON_SECRET`, `ESI_ISSUE_FORM_SECRET`, `ESI_ISSUE_PROMPTS_ENABLED`, `ESI_HOST_HEALTH_ENABLED`, `ESI_HOST_HEALTH_ALERT`.

### Chronicle AI, DMs, Hey Doud

`ESI_CHRONICLE_AI_ENABLED`, `ESI_CHRONICLE_TRAINING_INGEST`, `ESI_DM_ENCRYPTION_KEY`, `ESI_HEY_DOOD`, `ESI_HEY_DOOD_API_KEY`, `ESI_HEY_DOOD_API_BASE`, `ESI_HEY_DOOD_MODEL`, `ESI_HEY_DOOD_DEEP_MODEL`, `ESI_HEY_DOOD_TTS`, `ESI_HEY_DOOD_TTS_API_KEY`, `ESI_HEY_DOOD_TTS_VOICE`, `ESI_HEY_DOOD_TTS_MODEL`, `ESI_HEY_DOOD_TTS_BASE`, `ESI_DOUD_STT`, `ESI_DOUD_STT_API_KEY`.

### Desktop, phone, object store, CLIs

`ESI_DESKTOP_RELEASE_BASE_URL`, `ESI_DESKTOP_RELEASE_AUTH_TOKEN`, `ESI_DESKTOP_RELEASE_GITHUB_REPO`, `ESI_DESKTOP_RELEASE_DEBUG_ASSETS`, `ESI_DESKTOP_WINDOWS_IA32_DOWNLOAD_URL`, `ESI_DESKTOP_CHANNEL`, `ESI_WEB_BASE_URL`, `NEXT_PUBLIC_ESI_SITE_TIER`, `NEXT_PUBLIC_LINE_DOMAIN`, `LINE_PUBLIC_DOMAIN`, `NEXT_PUBLIC_SITE_URL`, `ESI_II1_PHONE_ORIGIN`, `ESI_OBJECT_STORE_MODE`, `ESI_OBJECT_STORE_S3_BUCKET`, `ESI_OBJECT_STORE_S3_PREFIX`, `ESI_OBJECT_STORE_LEGACY_S3_BUCKET`, `ESI_OBJECT_STORE_LEGACY_S3_PREFIX`, `ESI_II1_MEDIA_S3_BUCKET`, `ESI_II1_MEDIA_S3_REGION`, `ESI_II1_MEDIA_AWS_ACCESS_KEY_ID`, `ESI_II1_MEDIA_AWS_SECRET_ACCESS_KEY`, `ESI_WEB_ORIGIN`, `ESI_ACCESS_TOKEN`, `ESI_GOS_CLI_WIN_EXE_URL`, `BLENDER_PATH`, `ESI_DEV_COUNTRY`.

DNS helper scripts also read `GODADDY_API_KEY` and `GODADDY_API_SECRET`.

## Next steps

1. **Make the root scripts honest.** Rename `pipeline` to `tasks` in `turbo.json` (Turbo 2 requirement). Even then, `pnpm dev` will not start Esi, because `new/esi` is outside the pnpm workspace. Either add it to the workspace or document the `cd new/esi` path as the only dev entry.
2. **Close the local memory loop.** Run Core, set `ESI_OOO_CORE_URL` and `NEXT_PUBLIC_ESI_OOO_CORE_URL` to `http://127.0.0.1:8080`, then sign in with the GoTrue variables. Connector work still needs Rhino, Revit, or Illustrator.
3. **Clean the workspace map.** `packages/utils` has no package. `apps/*` are static archives. `hardware/README.md` is a Git LFS pointer, so this checkout has no firmware tree.
4. **Ship on the train.** Product changes branch toward `staging`, get checked on esi-test, then move to `main`. Promote is a separate step before `tryesi.com`. See [`new/esi/docs/SYSTEM_ARCHITECTURE.md`](new/esi/docs/SYSTEM_ARCHITECTURE.md) and [`new/esi/docs/RELEASE_STAGES.md`](new/esi/docs/RELEASE_STAGES.md).
