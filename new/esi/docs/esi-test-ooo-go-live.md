# esi-test OOO go-live — what **you** configure vs what **code/CI** already does

**Goal:** Every paid beta subscriber on `https://esi-test.vercel.app` gets hosted OOO + per-host Echo setup (Rhino, Revit, …) — no localhost.

See also: [echo-hosted-test-playbook.md](../../ooo/docs/echo-hosted-test-playbook.md) · [echo-host-lanes.md](../../ooo/docs/echo-host-lanes.md)

| Layer | You do (dashboard / one-time login) | Already in repo / CI |
|-------|-------------------------------------|----------------------|
| **Vercel** `esi-test` | Add env vars below → Redeploy | App code, `/get-ooo`, APIs |
| **GitHub** `nanaabat/nana` | Add secrets below | Workflows: Fly deploy, Rhino release, esi-test deploy |
| **Supabase (test project)** | Run SQL migration in dashboard | `supabase/migrations/20260618120000_ooo_connect.sql` |
| **Fly.io** | `flyctl auth login` + add `FLY_API_TOKEN` to GitHub | `ooo/fly.toml`, `ooo-core-fly-deploy.yml` |
| **Render** (Fly alternative) | [deploy-ooo-core-render.md](../../ooo/docs/deploy-ooo-core-render.md) — free or ~$7/mo | `ooo/render.yaml`, `ooo-core-render-deploy.yml` |

Your local `.env.local` does **not** contain Supabase keys — migrations and Vercel env must be done on the **test** Supabase project and **esi-test** Vercel project (not this laptop only).

---

## 1. Vercel — project `esi-test`

**Where:** [vercel.com](https://vercel.com) → project **esi-test** → Settings → Environment Variables  
**Apply to:** Production **and** Preview (same values).

### New vars (OOO online + Echo host lanes)

| Name | Value |
|------|--------|
| `ESI_OOO_CORE_URL` | `https://ooo-esi-test.onrender.com` |
| `NEXT_PUBLIC_ESI_OOO_CORE_URL` | `https://ooo-esi-test.onrender.com` |
| `ESI_RHINO_PLUGIN_RELEASE_BASE_URL` | `https://github.com/nanaabat/nana/releases/download/rhino-beta/` |
| `ESI_REVIT_PLUGIN_RELEASE_BASE_URL` | `https://github.com/nanaabat/nana/releases/download/revit-beta/` |
| `ESI_BETA_REQUIRE_SUBSCRIPTION` | `1` |
| `OOO_CORE_AUTH_SECRET` | Same secret as Render `ooo-esi-test` service |

### Should already be set (verify)

| Name | Example (test) |
|------|----------------|
| `NEXT_PUBLIC_APP_URL` | `https://esi-test.vercel.app` |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://YOUR_TEST_PROJECT.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJ...` (test project anon key) |
| `SUPABASE_SERVICE_ROLE_KEY` | `eyJ...` (test project — server only) |
| `STRIPE_SECRET_KEY` | `sk_test_...` |
| `STRIPE_PRICE_BETA_MONTHLY` | `price_...` |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | `pk_test_...` |

**After saving:** Deployments → … → **Redeploy** (or push to `staging` if Production branch = `staging`).

**Get project ID (for GitHub secret):** Settings → General → **Project ID** → copy into `VERCEL_PROJECT_ID_ESI_TEST`.

**Get org ID:** Vercel → Team Settings → General → **Team ID** → `VERCEL_ORG_ID`.

**API token:** Account Settings → Tokens → create → `VERCEL_TOKEN`.

---

## 2. GitHub — repo `nanaabat/nana`

**Where:** GitHub → **Settings** → **Secrets and variables** → **Actions**

### Secrets to add (if missing)

| Secret | How to get it |
|--------|----------------|
| `FLY_API_TOKEN` | See **Fly token (fix CI auth error)** below — required or workflow fails with *You must be authenticated to view this* |
| `VERCEL_TOKEN` | Vercel → Account → Tokens |
| `VERCEL_ORG_ID` | Vercel team **Team ID** |
| `VERCEL_PROJECT_ID_ESI_TEST` | esi-test project **Project ID** |
| `VERCEL_PROJECT_ID_ESI_MAIN` | esi-main project ID (main deploy workflow) |

Stripe / Supabase secrets may already exist from paid-beta setup — CI deploy workflows only need the rows above for OOO + esi-test web.

### What runs when secrets exist

| Workflow | Trigger | Result |
|----------|---------|--------|
| `ooo-core-fly-deploy.yml` | Push to `main`/`staging` under `ooo/` | `https://ooo-esi-test.fly.dev/health` |
| `ooo-rhino-plugin-release.yml` | Push under `ooo/connectors/ooo-for-rhino/` | Release **rhino-beta** with `rhino7.zip`, `rhino8.zip` |
| `esi-web-deploy-test.yml` | Push to `staging` under `new/esi/` | Deploy **esi-test.vercel.app** |

**Manual trigger:** Actions tab → workflow → **Run workflow**.

---

## 3. Supabase — **test** project only

Use the **same** Supabase project wired to esi-test (`NEXT_PUBLIC_SUPABASE_URL` on Vercel). Do **not** run on production/main Supabase.

### Order of migrations

1. **`20260617120000_paid_beta.sql`** — you said this is **already applied** ✓  
2. **`20260618120000_ooo_connect.sql`** — **apply now** for Time Machine / Rhino moments

### Option A — SQL Editor (fastest, ~2 min)

1. [Supabase Dashboard](https://supabase.com/dashboard) → **test** project  
2. **SQL Editor** → New query  
3. Open locally: `new/esi/supabase/migrations/20260618120000_ooo_connect.sql`  
4. Paste entire file → **Run**  
5. **Table Editor** → confirm tables: `ooo_vault_links`, `ooo_moments`, `ooo_timeline_lanes`

### Option B — Supabase CLI

```powershell
# One-time: install CLI, login, link test project
winget install Supabase.CLI
cd new\esi
supabase login
supabase link --project-ref YOUR_TEST_PROJECT_REF

# Apply pending migrations
supabase db push
```

Project ref = subdomain in `https://YOUR_REF.supabase.co`.

### Auth redirect (verify)

**Authentication** → **URL Configuration**:

- Site URL: `https://esi-test.vercel.app`  
- Redirect URLs include: `https://esi-test.vercel.app/auth/callback`

---

## 4. Fly.io (hosted OOO Core)

### Fly token (SSO — cannot use web UI)

Fly shows **“Access Tokens cannot be created… SSO”** on [personal_access_tokens](https://fly.io/user/personal_access_tokens). Use the CLI instead:

```powershell
flyctl auth login
flyctl orgs list
# Sidebar shows "Organization: Personal" → org slug is usually `personal`
flyctl tokens create org --name github-esi-test --expiry 8760h
```

Copy the **entire** token output (starts with `FlyV1` and a space). GitHub → **nanaabat/nana** → **Settings** → **Secrets and variables** → **Actions**:

- Name: `FLY_API_TOKEN`
- Value: paste token

Then **Actions** → **OOO Core deploy (Fly → esi-test)** → **Re-run all jobs**.

Optional local deploy (same login):

```powershell
cd ooo
.\scripts\fly-bootstrap.ps1
```

**Or local deploy once:**

```powershell
cd ooo
.\scripts\fly-bootstrap.ps1
```

Then set Vercel `ESI_OOO_CORE_URL` (section 1) and redeploy esi-test.

---

## 5. Verify (after all three)

```powershell
cd new\esi
.\scripts\go-live-verify.ps1
```

Or manually:

| Check | Expected |
|-------|----------|
| `curl https://ooo-esi-test.fly.dev/health` | HTTP 200 |
| `https://esi-test.vercel.app/api/ooo/session` (signed out) | 401, not 404 |
| Signed in + subscribed → same URL | `ooo_endpoint` = `https://ooo-esi-test.fly.dev`, `ready: true` |
| `https://github.com/nanaabat/nana/releases/tag/rhino-beta` | `rhino7.zip`, `rhino8.zip` |
| Supabase Table Editor | `ooo_moments` exists |

**Tester flow:** Subscribe → `/get-ooo` → **Set up this PC** → Rhino `OooConnect` → Studio **Live · OOO**.

---

## Quick “who does what”

| Task | You | Agent / repo |
|------|-----|----------------|
| Vercel env vars | ✓ paste in dashboard | docs + values above |
| GitHub secrets | ✓ paste in Settings | workflows ready |
| Supabase SQL | ✓ run in SQL Editor | migration file in repo |
| Fly login + token | ✓ | Dockerfile, fly.toml, CI |
| App code | — | ✓ pushed to `main` |

If you paste **Vercel token**, **project IDs**, and **Supabase project ref** in chat (or run the scripts locally after login), setup can be guided step-by-step — but dashboard secrets cannot be filled in without your account access.

<!-- deploy-trigger: 2026-06-17 -->
