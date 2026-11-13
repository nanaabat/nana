# Release stages developer → admin preview → production

Four URLs, three gates. **ESI is esixvv.com. Doud is wedoudin.com.** tryesi.com and www.tryesi.com 308 to esixvv.com. vault.tryesi.com, ii.tryesi.com, and legacy.tryesi.com stay on those hosts.

**Feature owners:** how one engineer ships one feature (deploy ≠ release, rings, DoD) → [`FEATURE_SHIPPING.md`](FEATURE_SHIPPING.md).

Stage hosts are **opaque subdomains** (not `dev` / `beta` / `staging`) so they are not easy to guess. **Do not link these from the public site or marketing.** Share only with the team (password manager / internal doc).

| Stage | URL | Git branch | Backends | Who |
|-------|-----|------------|----------|-----|
| **1. Developer** | **https://m7k9n2.tryesi.com** · [esi-test.vercel.app](https://esi-test.vercel.app) | `staging` | Test Supabase · `ooo-esi-test` | Team |
| **2. Admin preview** | **https://p4x2q8.tryesi.com** | `main` (preview deploy) | Prod Supabase · `ooo-esi-main` | `ESI_ADMIN_EMAILS` only |
| **3. Production** | [esixvv.com](https://esixvv.com) ESI · [wedoudin.com](https://wedoudin.com) Doud | `main` (promoted) | Production | Everyone |

```
feature PR → staging  →  m7k9n2.tryesi.com / esi-test
release PR staging → main  →  p4x2q8.tryesi.com  (+ auto FF staging when safe)
Promote workflow → wedoudin.com + www.wedoudin.com (Doud) and esixvv.com (ESI). tryesi.com 308s to esixvv.com. vault, ii, and legacy stay put. Blocked unless staging contains main.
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
4. QA on **https://m7k9n2.tryesi.com** (or esi-test). Set travel `on_test`; dogfood at ring `staff` on **test** Supabase.

### Gate 2 admin preview

1. Open a **PR `staging` → `main`** (title often `chore(release): …`).
2. Merge → deploy aliases **p4x2q8.tryesi.com** only (not tryesi.com).
3. Sign in on **https://p4x2q8.tryesi.com** with an admin email. Travel `on_beta`; keep prod ring at `staff` / `allowlist`.

```bash
npm run promote:check
npm run release:train-check
```

Push to `main` also runs **Sync staging from main** (fast-forward only) so esi-test does not drift behind hotfixes.

### Gate 3 production

GitHub → **Promote to tryesi.com (production)** → Run workflow.

**Cursor agents** cannot `workflow_dispatch` (installation token has `contents:write`, not `actions:write`). Use `repository_dispatch` instead (same gates):

```bash
npm run promote:tryesi --prefix new/esi
# or:
gh api -X POST repos/nanaabat/nana/dispatches \
  -f event_type=esi-promote-tryesi \
  -f 'client_payload[prod_migrations_applied]=true'
```

After Promote: widen rings / geo / grants on **prod** Supabase (`allowlist` → `beta` → `public`). That is audience expansion on the promoted build, not a substitute for gates 1–3.

Requires:

- `prod_migrations_applied=true` (you applied prod Supabase migrations)
- `staging` contains `main` (`release:train-check`)
- Parity gate (esi-test vs p4x2q8): sampled routes match, and preview Echo is not newer than esi-test. esi-test ahead of p4x2q8 warns and still passes (that is the next QA build).

---

## Gates cheat sheet

| Gate | Trigger | Host updated | Must pass |
|------|---------|--------------|-----------|
| 1 | Merge PR → `staging` | m7k9n2 / esi-test | PR CI; esi-test migration gate when SQL changes |
| 2 | Merge PR → `main` | p4x2q8 / esi-main | PR CI; env sync; parity vs esi-test |
| 3 | Manual Promote **or** agent `repository_dispatch` (`esi-promote-tryesi` / `npm run promote:tryesi`) | wedoudin.com + www.wedoudin.com and esixvv.com + www.esixvv.com. tryesi.com 308s to https://esixvv.com. Does not alias legacy.tryesi.com, vault.tryesi.com, or ii.tryesi.com | Migrations confirm; staging contains main; parity; smoke |

**Hobby / Vercel (team `esi-57eb`, stay on Hobby — do not assume Pro):**

| Cap | Hobby (docs 2026) | Scope |
|-----|-------------------|--------|
| Deployments / day | **100** | `owner` (whole team, not per project) |
| Concurrent builds | **1** | queue across projects |
| Builds / hour | **100** | Hobby |
| Cron jobs | up to 100 / project; **once per day** min interval | per project |
| Fast data transfer | ~100 GB / month | plan usage |

Sources: [Vercel Hobby plan](https://vercel.com/docs/plans/hobby), [Limits](https://vercel.com/docs/limits), [Cron usage](https://vercel.com/docs/cron-jobs/usage-and-pricing).

**CI-only Production (Hobby):** `new/esi/vercel.json` sets `git.deploymentEnabled: false` so GitHub→Vercel auto-deploys / PR previews do not burn the 100/day quota. Only Actions (`esi-web-deploy-test.yml` / `esi-web-deploy-main.yml`) run `vercel deploy --prod`.

**Legacy Vercel “Account is blocked” PR noise:** Commit statuses named `Vercel – esi-main-legacy`, `Vercel – esi-test-legacy`, and `Vercel – nana` come from an **old blocked Vercel account**, not team `esi-57eb`. They are unrelated to real `esi-pr-checks` / `ooo-pr-checks`. The esi-57eb API token cannot see or unlink those projects (`scripts/disconnect-legacy-vercel-git.mjs` confirms only `esi-main` / `esi-test`).

**If GitHub → Integrations cannot remove them** (common): do one of:

1. **Preferred — reclaim GitHub auth on the good account:** In the **esi-57eb** Vercel account, open [Account → Authentication](https://vercel.com/account/settings/authentication) and reconnect GitHub. Vercel only allows one Vercel account per GitHub login; reconnecting on the good account drops the blocked account’s Git link so it should stop posting those statuses. Confirm `esi-main` / `esi-test` on esi-57eb still show the repo under Project → Settings → Git.
2. **In-repo suppressor:** workflow `neutralize-legacy-vercel-statuses.yml` overwrites those three contexts with success on each PR (hack until the blocked account is gone).
3. **Support:** [Vercel Help](https://vercel.com/help) — ask them to disconnect `nanaabat/nana` from the blocked account’s legacy projects.

Branch protection / required-check cleanup needs **GitHub Pro** on this private repo (not available yet).

**Burn per feature ship (typical):** 1× esi-test + 1× esi-main ≈ **2** deploys; main→staging FF adds **1** more esi-test deploy (accepted). Promote / attach-domains are **alias-only**. Desktop release does not use Vercel quota.

**OOO Core:** AWS via `ooo-core-aws-deploy.yml` (primary). Render workflow is **manual-only** while instances stay warm for rollback.

**Realistic cadence on Hobby:** about **3–8 full train ships / day** if you batch and avoid preview spam; safer weekly target **10–20** feature ships with batched `staging` merges. Concurrent=1 means staging and main deploys serialize — do not expect parallel esi-test + esi-main builds.

**Hobby author gate:** deploy workflows must not amend the checkout commit to a local-only SHA. Commits that ship via CI should be authored by an account that can deploy on the Vercel team.

**Feature rings on this train:** see `feature-rings.mdc`. Host stage is the progressive test lane; Admin rings widen audience **on that host's DB** after the build is there — not instead of Promote.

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
