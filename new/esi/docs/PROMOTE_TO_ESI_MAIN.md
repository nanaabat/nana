# Promote esi-test → production (tryesi.com)

**Test:** `staging` → [esi-test.vercel.app](https://esi-test.vercel.app)  
**Production:** `main` → [tryesi.com](https://tryesi.com) (alias: [esi-main.vercel.app](https://esi-main.vercel.app))

Nothing ships to beta users until this checklist passes.

---

## 1. DNS (one-time)

**Full guide:** [`docs/tryesi-godaddy-dns.md`](tryesi-godaddy-dns.md)

**Today:** `tryesi.com` may still show GoDaddy “Coming Soon” until DNS is fixed.

**Quick manual fix at GoDaddy → DNS:**

| Type | Name | Value |
|------|------|-------|
| **A** | `@` | `76.76.21.21` |
| **CNAME** | `www` | `cname.vercel-dns.com` |

Also **turn off** GoDaddy Website Builder / Coming Soon on the domain.

**Automated:** `node scripts/configure-godaddy-dns-for-vercel.mjs` (needs `GODADDY_API_KEY` + `GODADDY_API_SECRET` from [developer.godaddy.com/keys](https://developer.godaddy.com/keys)).

Verify: `node scripts/verify-tryesi-dns.mjs`

---

## 2. Daily flow: test → beta preview → tryesi.com

**Full guide:** [`docs/PRODUCTION_PREVIEW.md`](PRODUCTION_PREVIEW.md) and [`docs/RELEASE_STAGES.md`](RELEASE_STAGES.md). Prefer **PRs** so CI runs before each gate.

```bash
# From repo root (nana)

# 1) Ship to esi-test via PR
#    Branch from origin/staging → open PR into staging → merge
# Wait for esi-test / m7k9n2 deploy; test auth, /echo, studio, Rhino

# 2) Check pending Supabase migrations
npm run migrations:pending --prefix new/esi

# 3) Apply new .sql files to BOTH databases (order matters):
#    - esi-test:  yxpoedffiylcjpbhzumt
#    - production: etboiirlkvsrlfgwwsaj
#    Supabase → SQL Editor, or: supabase db push
#    (esi-test may auto-apply on staging deploy when ESI_TEST_SUPABASE_DB_URL is set)

# 4) Promote code to main via PR staging → main
#    (emergency only: merge staging locally and push main)
# GitHub Actions → p4x2q8.tryesi.com (production Supabase + ooo-esi-main)
# tryesi.com is NOT updated yet

# 5) Parity + QA on production preview
cd new/esi && npm run promote:check && npm run release:train-check
# Open https://p4x2q8.tryesi.com login, /echo, Rhino with prod auth

# 6) Ship to everyone (manual UI or agent dispatch)
# GitHub → Actions → "Promote to tryesi.com (production)" → Run workflow
# Set prod_migrations_applied=true after prod SQL is applied
# Cursor agents (no actions:write): npm run promote:tryesi --prefix new/esi
```

---

## 3. Auth URLs (after domain change)

Run on **both** Supabase projects (test + production). Full Google branding guide: [`docs/tryesi-google-auth-branding.md`](tryesi-google-auth-branding.md).

```bash
cd new/esi
# Add SUPABASE_ACCESS_TOKEN to .env.local first (dashboard → Account → Tokens)
node scripts/sync-supabase-auth-urls.mjs --project-ref yxpoedffiylcjpbhzumt
node scripts/sync-supabase-auth-urls.mjs --project-ref etboiirlkvsrlfgwwsaj --site-url https://tryesi.com

# Custom auth domain (auth.tryesi.com) one-time:
node scripts/setup-tryesi-auth-branding.mjs
```

Production **Site URL** can be `https://tryesi.com`. Wildcards for esi-test and esi-main.vercel.app must stay.

---

## 4. Vercel env (esi-main)

`NEXT_PUBLIC_APP_URL` must be `https://tryesi.com` (no trailing slash).

**Required for checkout + auth parity with esi-test** without these, tryesi.com shows “Could not start checkout”.

```bash
cd new/esi
# 1) Fill .env.main.local (copy from .env.main.local.example)
# 2) Push GitHub secrets (for CI)
npm run secrets:push-main

# 3) Sync to Vercel (needs valid VERCEL_TOKEN create at https://vercel.com/account/tokens)
export VERCEL_TOKEN=...
export VERCEL_ORG_ID=team_...
export VERCEL_PROJECT_ID=prj_eWXtN2hOwFaUVrYoolnLVV5mVgrH
node scripts/sync-esi-main-vercel-env.mjs
```

**If `VERCEL_TOKEN` is expired:** paste vars manually in Vercel → **esi-main** → **Settings** → **Environment Variables** (Production + Preview). Run `node scripts/print-esi-main-vercel-env-checklist.mjs` for the key list.

GitHub secrets for CI: `ESI_MAIN_*` mirror of test (`ESI_TEST_*`), plus a fresh `VERCEL_TOKEN`.

---

## 5. Smoke after promote

| URL | Expect |
|-----|--------|
| https://tryesi.com/echo | 200 |
| https://tryesi.com/api/rhino/setup/version | Echo version matches staging |
| https://tryesi.com/api/ooo/session | 401 when signed out |
| https://tryesi.com/login | Google / magic link works |
| https://esi-test.vercel.app/... | Same flows on test host |

```bash
node scripts/smoke-echo-hosts.mjs
node scripts/verify-tryesi-dns.mjs
npm run desktop:preflight
# Uses MAIN_ESI_WEB_BASE_URL=https://tryesi.com when set
```

**Windows known publisher:** [`docs/KNOWN_PUBLISHER.md`](KNOWN_PUBLISHER.md)

---

## 6. What must stay separate

| | esi-test | production (tryesi.com) |
|--|----------|-------------------------|
| Supabase | `yxpoedffiylcjpbhzumt` | `etboiirlkvsrlfgwwsaj` |
| **OOO Core (Echo data)** | `ooo-esi-test.onrender.com` | **`ooo-esi-main.onrender.com`** |
| Stripe | sandbox (`pk_test_` / `sk_test_`) | live keys when billing opens |
| OOO Core auth secret | `ESI_TEST_OOO_CORE_AUTH_SECRET` | `ESI_MAIN_OOO_CORE_AUTH_SECRET` (different) |
| Git branch | `staging` | `main` |

**Do not** point tryesi.com at `ooo-esi-test` test Rhino/Echo work would mix with production.

Setup: `node scripts/setup-ooo-production-core.mjs` see `ooo/docs/deploy-ooo-core-render-main.md`.
