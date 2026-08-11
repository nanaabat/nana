# Production preview gate (`p4x2q8.tryesi.com`)

Opaque admin-preview host for production backends before public alias. See [`RELEASE_STAGES.md`](RELEASE_STAGES.md).

> **Full pipeline:** [`RELEASE_STAGES.md`](RELEASE_STAGES.md) developer → admin beta → production.

**Problem:** Code can work on [esi-test](https://esi-test.vercel.app) but break on [tryesi.com](https://tryesi.com) because they use different Supabase projects, OOO hosts, and auth domains and because `main` can drift ahead of `staging`.

**Solution:** Three gates. Public users only see gate 3.

```
feature PR → staging  →  m7k9n2.tryesi.com / esi-test   (developer test backends)
release PR → main     →  p4x2q8.tryesi.com             (admin beta prod backends)
manual Promote        →  tryesi.com                    (everyone)
```

---

## One-time setup

### 1. DNS `p4x2q8.tryesi.com`

GoDaddy → **tryesi.com** → DNS:

| Type | Name | Value |
|------|------|-------|
| **CNAME** | `p4x2q8` | `cname.vercel-dns.com` |

Vercel → **esi-main** → **Domains** → add `p4x2q8.tryesi.com`.

### 2. Supabase auth callbacks

```bash
cd new/esi
node scripts/sync-supabase-auth-urls.mjs --project-ref etboiirlkvsrlfgwwsaj --site-url https://tryesi.com
```

This includes `https://p4x2q8.tryesi.com/**` in redirect wildcards (`lib/config/public-hosts.ts`).

### 3. Stop surprise production deploys

**Vercel → esi-main → Settings → Git**

- Prefer **manual** production deploys, **or**
- Rely on GitHub **“Promote to tryesi.com”** workflow only for `tryesi.com` / `www`.

If Vercel Git auto-deploys `--prod` on every `main` push, `tryesi.com` will bypass the beta gate.

---

## Daily release train (PR-based)

### Gate 1 ship to test

```bash
git fetch origin
git checkout -b feat/your-change origin/staging
# ... commit ...
# open PR → staging; merge after CI
```

Wait for [esi-test.vercel.app](https://esi-test.vercel.app) / **m7k9n2**. Test auth, `/echo`, Rhino, studio.

### Gate 2 production preview (beta)

Open a **PR from `staging` into `main`** (preferred) and merge after review/CI.

```bash
# Equivalent local merge only for emergencies:
git checkout main && git pull
git merge staging -m "Promote esi-test to main (beta)."
git push origin main
```

GitHub **“Esi web deploy (main → esi-main)”** deploys and aliases **`p4x2q8.tryesi.com` only** (not `tryesi.com`).

Open [https://p4x2q8.tryesi.com](https://p4x2q8.tryesi.com) amber **Production preview** banner at top. Uses **production** Supabase (`auth.tryesi.com`) and **ooo-esi-main**.

Parity check (Echo version + routes must match esi-test):

```bash
cd new/esi
npm run promote:check
npm run release:train-check
```

### Gate 3 ship to everyone

When beta looks good:

1. GitHub → **Actions** → **Promote to tryesi.com (production)**
2. **Run workflow** (set `prod_migrations_applied=true`; optional deployment URL)
3. Workflow runs train + parity checks, then aliases **`tryesi.com`** + **`www.tryesi.com`**

Or locally (with Vercel CLI linked):

```bash
npm run promote:check
# vercel alias set <deployment-url> tryesi.com
# vercel alias set <deployment-url> www.tryesi.com
```

---

## Commands

| Command | Purpose |
|---------|---------|
| `npm run promote:check` | Fail if esi-test ≠ p4x2q8.tryesi.com (Echo + routes) |
| `npm run release:train-check` | Fail if staging does not contain main |
| `npm run echo:smoke` | Smoke test + auth bundle on test + tryesi.com |
| `npm run desktop:preflight` | Desktop contract on test + main URLs |

---

## What stays separate (by design)

| | esi-test | beta / tryesi.com |
|--|----------|-------------------|
| Supabase | test project | production (`auth.tryesi.com`) |
| OOO Core | `ooo-esi-test` | `ooo-esi-main` |
| Stripe | sandbox | production keys when live |
| Echo vault data | test only | production only |

Beta and tryesi.com share **code** and **production backend** only the hostname differs until promote.

---

## Fixing drift today

If tryesi.com / `main` is **ahead** of esi-test (`staging`):

```bash
# Preferred: let esi-sync-staging-from-main FF, or open PR main → staging
git checkout staging && git pull
git merge main -m "Sync staging with main before next feature."
# PR into staging, or push only in emergency
git push origin staging
```

Then always use **feature PR → staging → release PR → main → Promote** so test leads production.

---

## Related

- [`PROMOTE_TO_ESI_MAIN.md`](PROMOTE_TO_ESI_MAIN.md) full checklist
- [`esi-environments-test-vs-main.md`](esi-environments-test-vs-main.md) naming + env matrix
