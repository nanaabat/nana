# Release stages developer → admin preview → production

Four URLs, three gates. **Public users only see tryesi.com after gate 3.**

Stage hosts are **opaque subdomains** (not `dev` / `beta` / `staging`) so they are not easy to guess. **Do not link these from the public site or marketing.** Share only with the team (password manager / internal doc).

| Stage | URL | Git branch | Backends | Who |
|-------|-----|------------|----------|-----|
| **1. Developer** | **https://m7k9n2.tryesi.com** · [esi-test.vercel.app](https://esi-test.vercel.app) | `staging` | Test Supabase · `ooo-esi-test` | Team |
| **2. Admin preview** | **https://p4x2q8.tryesi.com** | `main` (preview deploy) | Prod Supabase · `ooo-esi-main` | `ESI_ADMIN_EMAILS` only |
| **3. Production** | [tryesi.com](https://tryesi.com) | `main` (promoted) | Production | Everyone |

```
push staging  →  m7k9n2.tryesi.com / esi-test
merge main    →  p4x2q8.tryesi.com  (+ auto FF staging when safe)
promote workflow → tryesi.com  (blocked unless staging contains main)
```

Canonical host constants: `new/esi/lib/config/public-hosts.ts` (`ESI_DEV_PREVIEW_HOST`, `ESI_BETA_PREVIEW_HOST`).

---

## One-time setup

```bash
cd new/esi
node scripts/setup-release-stages.mjs
```

---

## Daily flow

### Gate 1 developer

```bash
git push origin staging
```

Test on **https://m7k9n2.tryesi.com** (or esi-test).

### Gate 2 admin preview

```bash
git merge staging → main && git push origin main
```

Sign in on **https://p4x2q8.tryesi.com** with an admin email.

```bash
npm run promote:check
```

### Gate 3 production

GitHub → **Promote to tryesi.com (production)** → Run workflow.

---

## Retired hostnames

`dev.tryesi.com` and `beta.tryesi.com` are deprecated remove their Vercel domain bindings and GoDaddy CNAMEs when convenient so old URLs stop working.

---

## Related

- [`SYSTEM_ARCHITECTURE.md`](SYSTEM_ARCHITECTURE.md)
- [`PRODUCTION_PREVIEW.md`](PRODUCTION_PREVIEW.md)
- [`PROMOTE_TO_ESI_MAIN.md`](PROMOTE_TO_ESI_MAIN.md)
