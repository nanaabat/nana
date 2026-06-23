# Pilot Readiness Tests — Before 50 Users

Checklist to get ready for GSD / 50-person pilot. Run gates **in order**. Do not invite external cohort until **Gate 3** passes.

Related: [Pilot Knowledge Ladder](pilot-knowledge-ladder.md) · [MVP 1 Sub-Stages](mvp1-sub-stages.md) · [ADR-012 Esi binding](decisions/012-vault-binding-and-esi.md)

---

## Current status (engine)

| Area | Status |
|------|--------|
| L1 Geometry pool + deltas | Built (Rhino) |
| L2 States + branches + marriage | Built; `OooSelfTest` ALL PASS |
| L3 Events (capture + labels) | Built (Rhino) |
| L4 Decisions (`record.memory`) | Schema only — pilot UX TBD |
| 1E Persist (quit/reopen) | **Not verified live** |
| 1F Trust gate | **Not started** |
| Esi Timeline mirror | **Not wired** |
| Auth / multi-tenant hosted Core | **Not built** |
| Analytics event pipeline | **Not built** |

---

## Gate 0 — Automated (every deploy)

**Who:** Developer, CI  
**When:** Before any Rhino session or pilot invite

| # | Test | Command / action | Pass |
|---|------|------------------|------|
| 0.1 | Core health | `GET http://127.0.0.1:8080/health` | `ok` |
| 0.2 | Rust unit / API tests | `cargo test` | All pass |
| 0.3 | MVP 0 replay fixtures | included in `cargo test` | All pass |
| 0.4 | Rhino self-test (firewalled) | `OooSelfTest` in Rhino | **ALL PASS** |
| 0.5 | Plugin deploy | `deploy-plugin.ps1` (Rhino quit) | Build 0 errors |

**Blocks pilot if:** any 0.x fails.

---

## Gate 1 — MVP 1 sub-stages (single tester, local Core)

**Who:** You + 1 internal tester  
**Endpoint:** `localhost:8080` · `OOO_MVP1B=1`  
**Maps to knowledge levels:** L1–L3 (+ L2 states)

| Sub | Knowledge | Manual script | Pass criteria |
|-----|-----------|---------------|---------------|
| **1A See** | L3 events appear | Connect → 10 moves → History panel grows | 10 lines, labels readable, no lag |
| **1B Land spatial** | L1+L2 pose | Move → Land before move | Position exact (± tolerance) |
| **1C Land material** | L1 appearance | Recolor → Land before recolor | Color exact; pose still 1B |
| **1D Land geometry** | L1 shape | Trim/extrude/reshape → Land before | Shape + pool rebuild exact |
| **1E Persist** | L2 cross-session | Save → quit Rhino → reopen → connect auto | Full timeline; Land still exact |
| **1F Trust** | L2 full stance | 1 hr studio session; 10+ Landings | Tester says full stance; **0 wrong landings** |

**Doc scripts:** [mvp1a](mvp1a-rhino-session.md) … [mvp1d](mvp1d-rhino-session.md) sessions.

**Blocks pilot if:** 1E or 1F not passed.

---

## Gate 2 — Branching + marriage (L2 + L3 + L6)

**Who:** 2 internal testers  
**After:** Gate 1 through 1D minimum

| # | Test | Steps | Pass |
|---|------|-------|------|
| 2.1 | Fork explore | Land on past record → BranchExplore → edit | Main trunk unchanged |
| 2.2 | Fork merge CAD | BranchMerge → edit → main future on branch | Branch head has replayed main |
| 2.3 | Marry to parent | `OooMergeBranch` on child → immediate parent | Parent head advances; Land exact |
| 2.4 | Marry to main (skip gen) | On grandchild → pick **Main** in picker | Multi-hop fold; geometry sane |
| 2.5 | Great-grandchild | 4-deep branch → merge to main | Same as 2.4 (covered in self-test) |
| 2.6 | Any branch name | Repeat 2.3 on branch **hu** or any user-named branch | Same law — no special case |

**Blocks pilot if:** marriage wrong geometry or main trunk corrupted.

---

## Gate 3 — Internal cohort (5 users, 1 week)

**Who:** 5 trusted testers, same course/studio  
**Before:** Gate 1 **1E+1F** and Gate 2 pass

| # | Test | Pass |
|---|------|------|
| 3.1 | Each tester: connect, model 2 hr, Land 5× | All exact |
| 3.2 | At least 2 testers use branches | Fork + merge without support |
| 3.3 | Wrong-landing report | **Zero** in the week |
| 3.4 | Optional L4 | At least 3 “why” notes on branch merge (even if manual) |

**Exit:** [MVP Rollout Step 1](mvp-rollout.md) gate — *5+ testers, 0 wrong landings / week*.

**Blocks 50-user pilot if:** any wrong landing or data loss on quit/reopen.

---

## Gate 4 — Esi dual check (platform link)

**Who:** Dev + Esi web  
**Per ADR-012:** OOO check and Esi check are separate rows.

| # | OOO check | Esi check |
|---|-----------|-----------|
| 4.1 | Same `project_id` after `OooConnect` | Project visible in Esi |
| 4.2 | `GET /history` matches History panel | Timeline page shows same rows |
| 4.3 | Land in Rhino after Esi-created project | Chronicle still exact |
| 4.4 | Vault anchor has `esi_project_url` when hosted | Link opens correct project |

**Rule:** If Esi fails but OOO passes → fix integration, do not block engine.  
If OOO fails → stop.

**Blocks 50-user pilot on Esi-hosted path if:** chronicle mismatch or missing projects.

---

## Gate 5 — Security + analytics baseline (hosted pilot)

**Before** 50 users on **shared** Esi cloud (not 50× localhost).

| # | Requirement | Test |
|---|-------------|------|
| 5.1 | Auth on Core API | Unauthenticated submit/pull rejected |
| 5.2 | Project ACL | User A cannot read User B's `project_id` |
| 5.3 | TLS | No production HTTP |
| 5.4 | Blob access | Pool GET requires auth or signed URL |
| 5.5 | Event schema v1 | `land.completed`, `record.submitted`, `branch.merged` emitted |
| 5.6 | PII policy | No mesh bytes / full records in analytics sink |
| 5.7 | Sandbox firewall | Live doc cannot bind `sandbox_*` (self-test) |

**Blocks 50-user **hosted** pilot if:** 5.1–5.4 missing.

Local-only 50 laptops with local Core can skip 5.1–5.4 but **cannot** share one project.

---

## Gate 6 — Scale smoke (hosted, pre-50)

| # | Test | Target |
|---|------|--------|
| 6.1 | 50 projects, 1 user each, concurrent submit | p95 submit < 100 ms |
| 6.2 | 10 users, **same** project, sequential submit | No lost records |
| 6.3 | Pull at head after 500 records | < 500 ms with checkpoints (or document replay time) |
| 6.4 | Pool dedup | Unchanged geometry → 0 new bytes |
| 6.5 | Storage audit | Record avg size < 50 KB; no full model in record |

**Blocks 50-user shared-host pilot if:** 6.2 fails or pull unusably slow.

---

## Gate 7 — Pilot L4 (decisions) thin UX

Optional for first 50, recommended before marketing “memory” story.

| # | Test | Pass |
|---|------|------|
| 7.1 | Prompt on branch merge: optional “Why merge?” | Stored in `record.memory` |
| 7.2 | Named marker on record | Retrievable in history |
| 7.3 | Export sample project JSONL | Reviewers can read events without Rhino |

---

## Recommended order (next 2–4 weeks)

```
NOW     Gate 0 (OooSelfTest ALL PASS) ✅
        Gate 1E — quit/reopen persist
        Gate 1F — 1 internal trust week

THEN    Gate 2 live — marriage on real branch (any name)
        Gate 3 — 5 internal testers

PARALLEL (Esi team)  Gate 4 — Timeline parity

BEFORE 50 on cloud    Gate 5 + Gate 6

OPTIONAL              Gate 7 — L4 why-field
```

---

## Quick reference: what each gate proves for the ladder

| Gate | L1 Geometry | L2 States | L3 Events | L4 Decisions |
|------|-------------|-----------|-----------|--------------|
| 0 | Pool + replay | Chain integrity | Capture matrix | — |
| 1 | Land shape | Time travel | History lines | — |
| 2 | Rebase merge | Branches | Married replay | — |
| 3 | Trust | Sessions | Real commands | Optional why |
| 4 | — | Esi mirror | Chronicle sync | — |
| 5–6 | Secure blobs | Multi-tenant | Telemetry | Privacy |
| 7 | — | Markers | — | Pilot UX |

---

## Sign-off template

| Gate | Date | Owner | Pass? |
|------|------|-------|-------|
| 0 Automated | | | |
| 1 MVP 1 (1A–1F) | | | |
| 2 Branch / marriage | | | |
| 3 Internal cohort | | | |
| 4 Esi dual | | | |
| 5 Security | | | |
| 6 Scale smoke | | | |
| 7 L4 thin UX | | | |

**GSD cohort with public portfolio** = P0 analytics + P1 thumbnails minimum; Stripe when first paid beta.

**Esi product (previews, video, Stripe $20, analytics):** [esi-pilot-product.md](esi-pilot-product.md)
