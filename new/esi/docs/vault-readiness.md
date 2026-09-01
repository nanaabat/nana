# Vault readiness (do this before "add to vault")

**Order matters.**

1. **Vault foundation** must be clear and tested (this doc).
2. **Manual test** on esi-test using Echo only (today's real add path).
3. **Only then** expand or formalize other add-to-vault paths (`vault-entry-paths.md` Phase 2).

Do not widen add paths (web-only vault, II.I, fork flows, code sheets) until Phase 1 passes on esi-test.

Related:

- Model: [`vault-core-model.md`](vault-core-model.md)
- Add paths (later): [`vault-entry-paths.md`](vault-entry-paths.md)
- Smoke: `node scripts/vault-foundation-smoke.mjs`

---

## What "vault" means (must be true everywhere)

| Concept | One line |
|---------|----------|
| **Vault** | One project's memory boundary. Immutable `vault_id`. Renameable title. |
| **Sheet** | A tracked thing that evolves (today: mostly a CAD file via Echo). |
| **Seal** | Immutable remembered state of a Sheet. Never overwritten. |
| **Moment** | Fine grain between Seals (Echo). Not a Seal. |
| **Current** | What the team accepts now (`vault_sheets.current_seal_id` on main). |
| **Thread** | Optional line connecting Sheets. Not Crit Line. |
| **Chronicle** | Visual time machine. |
| **TEROS** | Versioning flow: Seal → Office Hours → Checks → Crit → Fold → Pinup. |

Engine stack: OOO → GOS / Git → TEROS → ESI + Line. Designers see Vault, Sheet, Seal, Chronicle, not engine names.

---

## Phase 0 — Infrastructure (once per host)

Run on **esi-test** first. Repeat on **p4x2q8 / esi-main** before prod QA.

| # | Check | How | Pass |
|---|-------|-----|------|
| 0.1 | Local model + manifest tests | `node scripts/vault-foundation-smoke.mjs --local` | all green |
| 0.2 | Migration applied (DB) | `node scripts/apply-aws-vault-core-schema-migration.mjs` (already run on esi-test) | `vault_sheets`, `vault_threads` exist |
| 0.3 | `canonical_vault_id` column | SQL or migration verify | yes |
| 0.4 | GOS delete policy gone | migration on host | no user delete on `gos_moments` |
| 0.5 | Code on esi-test | PR → `staging` → merge → m7k9n2 deploy | vault APIs live |
| 0.6 | Engine manifest v3 on host | `SMOKE_COOKIE=... node scripts/vault-foundation-smoke.mjs --base https://m7k9n2.tryesi.com` | `vault_core_model` present |

**esi-test DB:** migration `20260901140000` applied.  
**esi-test web:** vault foundation code must land on `staging` before Phase 1 (local branch only until PR).  
**esi-main:** run `node scripts/apply-aws-vault-core-schema-migration.mjs --also-main` when ready for p4x2q8.

---

## Phase 1 — Vault foundation (Echo-only add path)

Today, **sheets enter the vault through Echo / Rhino / GOS Seal**. That is the only add path you must prove before building more.

### 1A — Identity

| # | Test | Expected | Pass |
|---|------|----------|------|
| 1.1 | Create vault on web (`/projects/new`) | Row in `ooo_vault_links`, `canonical_vault_id` = `proj_*` | |
| 1.2 | `GET /api/projects/{id}/ooo/connect` | `vault_id` is `proj_*`, `project_id` is UUID | |
| 1.3 | `GET /api/projects/{id}/sheets` | `vault_id` + `project_id` in JSON | |
| 1.4 | Rhino OooConnect same vault | Same `proj_*` on PC1 and PC2 | |

### 1B — Sheet + Seal (Echo path)

| # | Test | Expected | Pass |
|---|------|----------|------|
| 1.5 | Save `.3dm`, OooConnect, first Seal | Sheet appears on Sheets tab | |
| 1.6 | Chronicle scrubber | Frame for that Seal; preview loads | |
| 1.7 | Second Seal on same sheet | New Seal; old Seal still in Chronicle | |
| 1.8 | Seal note required | Blank note rejected | |
| 1.9 | `vault_sheets` row | `current_seal_id` updates on main-lane Seal | |

### 1C — Optional Thread (API ready; Echo UI later)

| # | Test | Expected | Pass |
|---|------|----------|------|
| 1.10 | `POST .../sheets` with only `sheet_key` | Sheet row, no thread | |
| 1.11 | `POST .../sheets` with `thread_title` | Thread + link in `GET .../sheets` | |
| 1.12 | First Seal with `thread_title` on new sheet | Same as 1.11 if sheet was new | |

### 1D — TEROS collab (two people, one vault)

| # | Test | Expected | Pass |
|---|------|----------|------|
| 1.13 | Contributor Seal on lane (not main) | Concurrent lane; main Current unchanged | |
| 1.14 | Open Office Hours (lane → main) | Open on Office Hours tab | |
| 1.15 | Checks | Pass/fail visible; fail blocks Fold | |
| 1.16 | Crit + Crit Line | Comments on session; Current unchanged | |
| 1.17 | Fold | New main Seal; Pinup wall; history kept | |
| 1.18 | `current_seal_id` after Fold | Points at folded Seal, not lane tip | |

### 1E — Line vs Thread (naming)

| # | Test | Expected | Pass |
|---|------|----------|------|
| 1.19 | Vault Line | Group chat on vault; context chips | |
| 1.20 | Crit Line | Critique on open Office Hours only | |
| 1.21 | No "Thread Line" in new UI copy | Crit Line label where critique lives | |

### 1F — What we are NOT testing yet

Skip until Phase 1 passes:

- Web-only vault without Echo (no sheets until connect)
- Fork / II.I create vault
- Code sheet `POST .../sheets/code`
- Vault-at-T Chronicle composite
- Thread Chronicle
- tryesi.com (Promote + rings)

---

## Phase 2 — Add to vault (after Phase 1 sign-off)

Only start when every Phase 1 row is checked on **esi-test**.

| Track | Work |
|-------|------|
| **Document** | Finalize `vault-entry-paths.md` per path with pass criteria |
| **Web create** | Vault without Rhino; clear empty state until first Echo bind |
| **Fork / II.I** | Same identity rules; child `proj_*` |
| **Desk** | Thread picker on Knife; canonical id in bind sidecar |
| **Code** | git sheet + TEROS Fold |

---

## Phase 3 — Host rollout

| Host | When |
|------|------|
| esi-test (m7k9n2) | Phase 1 manual QA |
| p4x2q8 | Phase 1 repeat after esi-main migration |
| tryesi.com | After staging → main train + Promote |

---

## Sign-off template

```
Vault Phase 1 — esi-test
Date:
Tester:

Phase 0: [ ] pass
Phase 1A Identity: [ ] pass
Phase 1B Sheet+Seal: [ ] pass
Phase 1C Thread optional: [ ] pass
Phase 1D TEROS collab: [ ] pass
Phase 1E Line naming: [ ] pass

Blockers:
-

Approved to start Phase 2 add paths: [ ] yes  [ ] no
```

---

## Quick commands

```bash
# Before deploy (local)
node scripts/vault-foundation-smoke.mjs --local

# After deploy on esi-test (manifest needs session cookie)
SMOKE_COOKIE="..." node scripts/vault-foundation-smoke.mjs --base https://m7k9n2.tryesi.com
SMOKE_COOKIE="..." node scripts/vault-foundation-smoke.mjs --project <project-uuid>

# Apply schema to prod DB (when ready)
node scripts/apply-aws-vault-core-schema-migration.mjs --also-main
```
