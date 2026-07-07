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

## 2. Daily flow: test → main

```bash
# From repo root (nana)

# 1) Ship to esi-test
git checkout staging && git pull
# ... commit features ...
git push origin staging
# Wait for esi-test deploy; test auth, /echo, studio, Rhino

# 2) Check pending Supabase migrations
npm run migrations:pending --prefix new/esi

# 3) Apply new .sql files to BOTH databases (order matters):
#    - esi-test:  yxpoedffiylcjpbhzumt
#    - production: etboiirlkvsrlfgwwsaj
#    Supabase → SQL Editor, or: supabase db push

# 4) Promote code
git checkout main && git pull
git merge staging -m "Promote esi-test to main (beta)."
git push origin main
# GitHub Actions or Vercel deploys esi-main → tryesi.com
```

---

## 3. Auth URLs (after domain change)

Run on **both** Supabase projects (test + production):

```bash
cd new/esi
SUPABASE_ACCESS_TOKEN=sbp_... node scripts/sync-supabase-auth-urls.mjs --project-ref yxpoedffiylcjpbhzumt
SUPABASE_ACCESS_TOKEN=sbp_... node scripts/sync-supabase-auth-urls.mjs --project-ref etboiirlkvsrlfgwwsaj
```

Production **Site URL** can be `https://tryesi.com`. Wildcards for esi-test and esi-main.vercel.app must stay.

---

## 4. Vercel env (esi-main)

`NEXT_PUBLIC_APP_URL` must be `https://tryesi.com` (no trailing slash).

```bash
# Local: load .env.main.local then sync (needs VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID)
node scripts/sync-esi-main-vercel-env.mjs
```

GitHub secrets for CI: `ESI_MAIN_*` mirror of `ESI_TEST_*` (production Supabase, live Stripe when ready).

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
npm run desktop:preflight
# Uses MAIN_ESI_WEB_BASE_URL=https://tryesi.com when set
```

---

## 6. What must stay separate

| | esi-test | production (tryesi.com) |
|--|----------|-------------------------|
| Supabase | `yxpoedffiylcjpbhzumt` | `etboiirlkvsrlfgwwsaj` |
| Stripe | sandbox (`pk_test_` / `sk_test_`) | live keys when billing opens |
| OOO Core | `ooo-esi-test.onrender.com` | production Core URL |
| Git branch | `staging` | `main` |

**Do not** point tryesi.com at the esi-test Supabase project.
