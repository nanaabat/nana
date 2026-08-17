# Feature shipping (industry model)

How one engineer owns one feature end-to-end, the same way large orgs scale to many parallel ships.

This is the developer playbook. Host URLs and Promote mechanics: [`RELEASE_STAGES.md`](RELEASE_STAGES.md). Architecture: [`SYSTEM_ARCHITECTURE.md`](SYSTEM_ARCHITECTURE.md).

---

## Mental model (deploy ≠ release)

| Concept | Meaning | Who moves it |
|---------|---------|--------------|
| **Build / deploy** | Code is running on a host | Merge to `staging` / `main`, or **Promote** for tryesi.com |
| **Release** | Real users can see *this* feature | **You**, by widening that feature’s **ring** on the right DB |
| **Kill switch** | Instant hide without redeploy | Set flag `enabled=false` or ring `off` |

**Promote is not “ship my feature.”** Promote points tryesi.com at a **whole build**. Your feature’s public GA is a **ring widen** after that build is on tryesi (or you keep the ring dark until ready).

Hundreds of engineers can merge daily because:

1. Short-lived branches, trunk-ish train (`staging` → `main`).
2. Risky UI ships **dark** (`staff` / `off` on prod).
3. Each owner releases **their** audience independently via rings.
4. One shared Promote cadence (or batch), not one Promote per feature.

---

## You own the feature

As feature owner you own:

- Design + code + tests for that slice
- Feature flag key + default rings on **test** and **prod** DBs
- QA on **m7k9n2**, then **p4x2q8**
- Asking for (or waiting on) **Promote** when the *build* should go public
- Widening rings / grants / geo for *your* key
- Rollback (ring down or disable) if it breaks
- Issue Care / ops notes for user-facing regressions

You do **not** need a separate “release engineer” for a normal feature. Release owner may batch Promote; you still own ring GA.

---

## Stages (what you do where)

```
brief → PR → staging (m7k9n2) → main (p4x2q8) → Promote (tryesi) → widen YOUR ring
```

| Gate | Host | Branch action | Your job | Ring (that host’s DB) |
|------|------|---------------|----------|------------------------|
| 0 Design | — | Optional short brief in PR | Scope, flag key, risk, rollback | — |
| 1 Dogfood | **m7k9n2** | PR → **`staging`** | CI green; QA yourself; travel `on_test` | `staff` (optional allowlist) on **test** Supabase |
| 2 Internal prod | **p4x2q8** | PR **`staging` → `main`** | QA on prod backends; travel `on_beta` | `staff` / tight allowlist on **prod** Supabase |
| 3 Public host | **tryesi.com** | **Promote** (shared) | Confirm your flag still dark or intentional | Usually still `staff` until you widen |
| 4 Feature GA | tryesi.com | Admin → Products → **Feature promote** | Advance **your** key only | `allowlist` → `beta` → `public` |

Test and prod Supabase do **not** share flag rows. Flip rings on the DB that backs the host you are validating.

---

## Definition of done (per gate)

### Gate 1 — merge to `staging`

- [ ] Branched from current `staging`
- [ ] Feature key registered; user-visible paths gated with `isFeatureEnabled` (server)
- [ ] Default on **prod** DB: `off` or `staff` (never jump to `public` for new risk)
- [ ] `esi-pr-checks` green
- [ ] Smoke on **https://m7k9n2.tryesi.com**
- [ ] Travel mark `on_test` (optional but preferred)

### Gate 2 — merge to `main`

- [ ] Gate 1 done; no “main-only” skip of esi-test for tryesi-bound work
- [ ] Smoke on **https://p4x2q8.tryesi.com** (admin account)
- [ ] Prod migrations applied if this PR adds them (or noted for Promote checkbox)
- [ ] Travel `on_beta`

### Gate 3 — Promote (build)

- [ ] Usually a **release owner** action when the p4x2q8 batch is good
- [ ] You do **not** block every feature on its own Promote
- [ ] If your feature must not appear yet: leave prod ring `off`/`staff`

### Gate 4 — your feature GA (Feature promote)

- [ ] Build already on tryesi.com (after some GitHub Promote)
- [ ] Admin → Products → **Feature promote** on **prod** DB (or Rollback audience)
- [ ] Or use `<FeatureGate flag="…">` in UI so rings actually hide surfaces
- [ ] Watch errors / Issue Care; rollback is one click (no redeploy)

#### Feature promote → `public` (hardened)

Earlier steps (`off` → `staff` → `allowlist` → `beta`, plus travel notes) stay available to Products admins with the usual capability. Widening the audience ring to **`public`** is release-owner-only and requires tryesi evidence:

| Guard | How |
|-------|-----|
| **Release owner** | Email listed in **`ESI_FEATURE_RELEASE_OWNERS`** (comma-separated). Not the same as `ESI_ADMIN_EMAILS` / team Products admins unless you also list them here. Empty env → nobody may Feature-promote to `public`. |
| **Travel** | Flag travel stage must already be **`on_prod`** (tryesi travel note). |
| **Tryesi Promote stamp** | Either set **`ESI_LAST_TRYESI_PROMOTE_AT`** to an ISO timestamp after GitHub Promote succeeds (auto-stamped by **Promote to tryesi.com** / **Seed Feature promote env** workflows), **or** a release owner clicks **Record tryesi Promote** in Admin → Products (writes `release_promote_events`). |
| **Audit** | Each Feature promote / rollback writes `feature_promote_audit` (actor, key, from/to ring & travel, timestamp, summary). Service-role only. |

This does **not** re-run GitHub Promote or move Vercel aliases. Apply migration `20260812120000_feature_promote_audit.sql` on the DB that backs the host where you Feature-promote.

---

## How this scales (1000+ engineers)

| Practice | Why |
|----------|-----|
| One owner per feature key | Clear pager / decision rights |
| Small PRs, short branches | Less merge hell; train stays moving |
| Dark launch on prod | Deploy often; expose when ready |
| Rings for GA | Parallel features; no queue for “my Promote” |
| Shared Promote | tryesi.com stays stable; not flapping per PR |
| Host train non-negotiable | Test backends before prod backends |
| Flags in code paths | Hiding a nav link is not a release |
| Hobby-aware cadence | Batch merges; avoid dual Vercel Git+Actions burns |

**Anti-patterns**

- Long-lived feature branch that merges straight to `main`
- “It’s on p4x2q8 so it’s in production”
- Setting prod `public` before m7k9n2 QA
- Asking for Promote for every small flag flip
- Shipping without a feature key “because it’s small”

---

## Feature brief (paste into PR for non-trivial work)

```markdown
### Feature brief
- **Key:** `my_feature_key`
- **Owner:** @you
- **Risk:** low | medium | high
- **Hosts to QA:** m7k9n2 → p4x2q8 → (ring on tryesi)
- **Prod default ring:** off | staff
- **Rollback:** disable flag / ring off
- **Migrations:** none | listed filenames
- **Depends on Promote?** no (dark ok) | yes (needs build on tryesi first)
```

---

## Hobby / deploy budget (operator note)

Team **esi-57eb** is on Vercel Hobby (~100 deploys/day, 1 concurrent build). Prefer CI-owned Production deploys; do not treat every push as a free preview. Batch merges when possible. Ring widens do **not** spend deploy quota.

---

## Related

- [`RELEASE_STAGES.md`](RELEASE_STAGES.md) — hosts and Promote
- [`PROMOTE_TO_ESI_MAIN.md`](PROMOTE_TO_ESI_MAIN.md) — promote runbook
- `.cursor/rules/feature-rings.mdc` — `isFeatureEnabled` rules
- `.cursor/rules/release-train.mdc` — train hard rules
- Admin → **Products** — rings, grants, geo, Release Travel
