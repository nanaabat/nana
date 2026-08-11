# Release stages developer → admin preview → production

Four URLs, three gates. **Public users only see tryesi.com after gate 3.**

Stage hosts are **opaque subdomains** (not `dev` / `beta` / `staging`) so they are not easy to guess. **Do not link these from the public site or marketing.** Share only with the team (password manager / internal doc).

| Stage | URL | Git branch | Backends | Who |
|-------|-----|------------|----------|-----|
| **1. Developer** | **https://m7k9n2.tryesi.com** · [esi-test.vercel.app](https://esi-test.vercel.app) | `staging` | Test Supabase · `ooo-esi-test` | Team |
| **2. Admin preview** | **https://p4x2q8.tryesi.com** | `main` (preview deploy) | Prod Supabase · `ooo-esi-main` | `ESI_ADMIN_EMAILS` only |
| **3. Production** | [tryesi.com](https://tryesi.com) | `main` (promoted) | Production | Everyone |

```
feature PR → staging  →  m7k9n2.tryesi.com / esi-test
release PR staging → main  →  p4x2q8.tryesi.com  (+ auto FF staging when safe)
Promote workflow → tryesi.com  (blocked unless staging contains main)
```

Canonical host constants: `new/esi/lib/config/public-hosts.ts` (`ESI_DEV_PREVIEW_HOST`, `ESI_BETA_PREVIEW_HOST`).

**Prefer PRs over direct pushes** to `staging` / `main`. Cutover or emergency direct pushes are allowed only when a PR would block recovery; sync `staging` afterward and prefer a follow-up PR note.

---

## One-time setup

```bash
cd new/esi
node scripts/setup-release-stages.mjs
```

---

## Daily flow (PR-based)

### Gate 1 developer

1. Branch from current **`staging`**.
2. Open a **PR into `staging`** (CI: `esi-pr-checks.yml`).
3. Merge → GitHub Actions deploys **esi-test** / **m7k9n2.tryesi.com**.
4. QA on **https://m7k9n2.tryesi.com** (or esi-test).

### Gate 2 admin preview

1. Open a **PR `staging` → `main`** (title often `chore(release): …`).
2. Merge → deploy aliases **p4x2q8.tryesi.com** only (not tryesi.com).
3. Sign in on **https://p4x2q8.tryesi.com** with an admin email.

```bash
npm run promote:check
npm run release:train-check
```

Push to `main` also runs **Sync staging from main** (fast-forward only) so esi-test does not drift behind hotfixes.

### Gate 3 production

GitHub → **Promote to tryesi.com (production)** → Run workflow.

Requires:

- `prod_migrations_applied=true` (you applied prod Supabase migrations)
- `staging` contains `main` (`release:train-check`)
- Parity gate (esi-test vs p4x2q8)

---

## Gates cheat sheet

| Gate | Trigger | Host updated | Must pass |
|------|---------|--------------|-----------|
| 1 | Merge PR → `staging` | m7k9n2 / esi-test | PR CI; esi-test migration gate when SQL changes |
| 2 | Merge PR → `main` | p4x2q8 / esi-main | PR CI; env sync; parity vs esi-test |
| 3 | Manual Promote workflow | tryesi.com + www | Migrations checkbox; staging contains main; parity; smoke |

**Hobby / Vercel:** deploy workflows must not amend the checkout commit to a local-only SHA (Hobby author matching fails). Commits that ship via CI should be authored by an account that can deploy on the Vercel team.

**Branch protection:** private repos need **GitHub Pro** (or public) for classic branch protection / rulesets. Until then, enforce the PR train by habit + this checklist. When Pro is available: require PRs + status checks on `staging` and `main` (see end of this doc).

---

## Retired hostnames

`dev.tryesi.com` and `beta.tryesi.com` are deprecated remove their Vercel domain bindings and GoDaddy CNAMEs when convenient so old URLs stop working.

---

## When Pro is available: branch protection clicks

GitHub → **Settings** → **Branches** (or **Rules** → **Rulesets**):

For **`staging`** and **`main`**:

- [ ] Require a pull request before merging
- [ ] Require status checks: `lint · typecheck · test · migrations` (esi-pr-checks)
- [ ] Do not allow bypassing for admins if you want hard enforcement
- [ ] Restrict who can push (optional)

Do **not** block the `esi-sync-staging-from-main` bot from fast-forwarding `staging` when it is a pure FF from `main` (allow GitHub Actions write, or leave sync as a required manual FF if protection blocks the token).

---

## Related

- [`SYSTEM_ARCHITECTURE.md`](SYSTEM_ARCHITECTURE.md)
- [`PRODUCTION_PREVIEW.md`](PRODUCTION_PREVIEW.md)
- [`PROMOTE_TO_ESI_MAIN.md`](PROMOTE_TO_ESI_MAIN.md)
