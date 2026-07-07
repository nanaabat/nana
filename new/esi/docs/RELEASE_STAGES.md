# Release stages — developer → admin beta → production

Four URLs, three gates. **Public users only see tryesi.com after gate 3.**

| Stage | URL | Git branch | Backends | Who |
|-------|-----|------------|----------|-----|
| **1. Developer** | [dev.tryesi.com](https://dev.tryesi.com) · [esi-test.vercel.app](https://esi-test.vercel.app) | `staging` | Test Supabase · `ooo-esi-test` | Team / feature work |
| **2. Admin beta** | [beta.tryesi.com](https://beta.tryesi.com) | `main` (preview deploy) | **Production** Supabase · `ooo-esi-main` | `ESI_ADMIN_EMAILS` only |
| **3. Production** | [tryesi.com](https://tryesi.com) | `main` (promoted) | Production | Everyone |

```
push staging  →  dev.tryesi.com / esi-test     (break things here)
merge main    →  beta.tryesi.com              (admins QA prod config)
promote workflow → tryesi.com                 (public)
```

---

## One-time setup

```bash
cd new/esi
node scripts/setup-release-stages.mjs
```

This runs:

1. GoDaddy CNAME: `dev` + `beta` → `cname.vercel-dns.com`
2. Vercel: `dev.tryesi.com` on **esi-test**, `beta.tryesi.com` on **esi-main**
3. Supabase auth redirect URLs (prod + test projects)
4. Vercel API: `autoAssignCustomDomains=false` on esi-main (when `VERCEL_TOKEN` set)

**Manual if API fails:** Vercel → esi-main → Settings → Git → turn off automatic production domain assignment.

---

## Daily flow

### Gate 1 — developer

```bash
git checkout staging && git push origin staging
```

Test on **dev.tryesi.com** or esi-test: auth, `/echo`, Rhino, studio.

### Gate 2 — admin beta

```bash
git checkout main && git merge staging && git push origin main
```

CI deploys **beta.tryesi.com** (not tryesi.com). Sign in with an admin email from `ESI_ADMIN_EMAILS`.

```bash
npm run promote:check
```

### Gate 3 — production

GitHub → **Promote to tryesi.com (production)** → Run workflow.

---

## Admin beta gate

`beta.tryesi.com` middleware requires:

- Signed in
- Email in `ESI_ADMIN_EMAILS` (OG admins)

Others see `/admin-preview-denied`. DB team admins should use dev/esi-test until promote, or add their email to `ESI_ADMIN_EMAILS` for beta QA.

---

## Related

- [`PRODUCTION_PREVIEW.md`](PRODUCTION_PREVIEW.md) — parity checks + promote workflow
- [`PROMOTE_TO_ESI_MAIN.md`](PROMOTE_TO_ESI_MAIN.md) — full checklist
- [`esi-environments-test-vs-main.md`](esi-environments-test-vs-main.md) — env matrix
