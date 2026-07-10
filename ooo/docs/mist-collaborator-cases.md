# Mist Collaborator Cases — Echo Test Plan

**Mist** = multi-actor collaboration on one vault: invite, role-gated write, branch-first edits, owner-controlled merge to `main`, and automatic reflect on every connected host (“someone pushed”) — no manual send-in.

| | |
|--|--|
| **First ship surface** | Echo (`OOO-ECHO-r1` + collaborators ACL + Merge room / `OOO-MERGE-1`) |
| **Not a new SKU (beta)** | Capability on Echo; optional Mist-only SKU later |
| **Hosting gate** | [esi-test Phase 4](esi-test-ooo-hosting-plan.md#phase-4--collaborators--forks-exact-memory-online) |
| **Rhino ship path** | [mist-rhino-mvp-scenarios.md](mist-rhino-mvp-scenarios.md) |
| **Related** | [esi-ooo-connect-plan.md](esi-ooo-connect-plan.md) · [ADR-006](decisions/006-concurrent-submit.md) · [ooo-merge-room-v1.md](../../new/esi/docs/ooo-merge-room-v1.md) · [pilot-readiness-tests.md](pilot-readiness-tests.md) (Gate 5.6) |

---

## What Mist is

```
Owner vault ──invite──► Collaborator
       │                      │
       │                      ▼ edit
       │               tl_collab_branch
       │                      │
       │               propose merge
       ▼                      ▼
  Merge room ◄── owner decides main ──► tl_main
       │
       ▼ push appears (both vaults)
  Owner host + Collaborator host
```

- Same `vault_id` / Esi project for all Mist members (not a fork).
- Collaborator edits land on a **branch**, not silent overwrite of `main`.
- Owner (or granted maintainer) decides what becomes `main` via Merge room.
- After merge (or shared-branch push), every connected Echo host shows inbound activity — Land/pull materializes without re-import.

---

## Roles

From Esi `project_collaborators` (`new/esi/app/api/projects/[id]/collaborators`).

| Role | Mist power |
|------|------------|
| **owner** | Invite/remove; set who can merge; decide what becomes `main` |
| **maintainer** | Merge to `main` if owner grants |
| **contributor** | Write to own/assigned branches; propose merge |
| **reviewer** | See pushes; approve/reject merge; no geometry write |
| **viewer** | Read Chronicle / see “someone pushed”; no write |

**Beta default:** only **owner** (and optionally **maintainer**) can set `main`. Contributors never silent-overwrite `main`.

---

## Built vs needed

| Piece | Status |
|-------|--------|
| `project_collaborators` + roles | Built (Esi) |
| Owner-only invite API | Built |
| Ownership transfer (target must be collaborator) | Built |
| Echo capture / Land / History (solo) | Built (Rhino; Revit scaffold) |
| Branch + merge commands (Rhino) | Partial (local/explore) |
| Hosted Core JWT v2 + vault grants (`mintOooCoreTokenV2`) | Built — session `mist_vault_grants` |
| Core submit ACL (contributor → non-`tl_main` only) | Built |
| Auto-reflect poll `GET /api/ooo/mist/push` | Built (poll MVP) |
| Rhino toast on `has_new` | **Next** — wire poll in AccessRecheck / History |
| Merge room as owner gate for Mist | Spec + `lib/db/merge.ts` |
| Deploy + migration on esi-test (Phase 4 live) | **Pending** — code ready; joint-test needs two machines on hosted Core |

**Echo Mist joint-test gate:** invite → same vault ACL → branch write → owner merge → push appears on both machines. Rhino steps: [mist-rhino-mvp-scenarios.md](mist-rhino-mvp-scenarios.md#1-echo-mvp-rhino--first-ship).

---

## Case matrix

### Case 1 — Shared file, branch-first, owner merge

Same project / same `vault_id`. Collaborator edits → records on a **branch**, not `main`. Merge UI shows collaborator + diff/preview. Owner accepts → integration record becomes `main`. Both vaults refresh: **“A pushed / merge landed”** — no manual file send.

| | |
|--|--|
| **Pass** | Owner and collaborator both see new `main` head; local host can Land/pull without re-import |
| **Fail** | Flat file handoff; collaborator writes straight to `main`; only one machine sees history |

### Case 2 — Concurrent edit (fork-on-conflict)

Both edit from same head before either syncs. Per [ADR-006](decisions/006-concurrent-submit.md): second submit **auto-forks**; neither work is lost. UI: “concurrent — continue on fork / open Merge room.”

| | |
|--|--|
| **Pass** | Two timelines preserved; owner can merge either/both via Merge room; no silent last-write-wins |
| **Fail** | One submit discarded; last-write-wins on geometry |

### Case 3 — Role-gated merge

Contributor proposes merge; reviewer can approve; only owner/maintainer can **Set Current / merge to main**. Contributor cannot rewrite `main` pointer.

| | |
|--|--|
| **Pass** | Unauthorized merge returns 403; authorized merge updates all vaults |
| **Fail** | Contributor sets `main`; reviewer can write geometry |

### Case 4 — Reject / abandon

Owner rejects merge or collaborator abandons branch. `main` unchanged; branch retained for later.

| | |
|--|--|
| **Pass** | Collaborator still sees their branch; owner vault never jumped |
| **Fail** | Reject deletes collaborator work; `main` moves anyway |

### Case 5 — Pull appearance (“someone pushed”)

After merge (or after contributor push to a shared branch), every connected Echo host shows an inbound event — not a chat file drop. Optional: Land to materialize if local doc is behind.

| | |
|--|--|
| **Pass** | No “email me the .3dm”; Chronicle + host toast/badge is enough |
| **Fail** | Manual send-in required for the other vault to update |

### Case 6 — Cross-host same Mist

Owner on Rhino, collaborator on Revit/IL (when that host ships) — **same vault**. Mist rules identical; host only differs in capture/Land.

| | |
|--|--|
| **Pass** | Same `project_id` / `vault_id`; merge on Esi; both hosts see push |
| **Order** | Rhino↔Rhino first; cross-host when second Echo host is joint-test ready |

### Case 7 — Viewer / pin-up only

Invite as viewer. They scrub Chronicle and see pushes; cannot submit records or merge.

| | |
|--|--|
| **Pass** | Write APIs blocked; read timeline works |
| **Fail** | Viewer can submit or merge |

### Case 8 — Fork vs Mist share

| Path | Identity |
|------|----------|
| **Mist share** | Same `vault_id` |
| **Fork** | New vault + `fork_parent_vault_id` (lineage copy) |

| | |
|--|--|
| **Pass** | Invite keeps one vault; Fork creates two; parent history exact at fork point |
| **Fail** | Invite creates a second vault; fork loses parent chronicle |

### Case 9 — Offline then sync

Collaborator works offline on a branch; reconnect submits; appears as push/propose-merge when online.

| | |
|--|--|
| **Pass** | No lost records; conflict path falls into Case 2 if needed |
| **Fail** | Offline edits dropped on reconnect |

### Case 10 — Ownership transfer

Existing transfer API: target must already be collaborator. After transfer, new owner controls `main`.

| | |
|--|--|
| **Pass** | Old owner demoted; merge rights follow new owner |
| **Fail** | Transfer to non-collaborator; old owner keeps sole merge power |

---

## Placement across models

| Model | Mist relationship |
|-------|-------------------|
| **Echo** | First ship surface — past/present collab |
| **ORWD** | Same Mist ACL; explore branches still cannot auto-apply to `main` without human accept |
| **TINUM** | Same Mist vault across hosts; no second invite system |
| **Mist as own SKU later** | Only if productizing “collab-only” without full Echo — **not required for beta** |

---

## Beta test order (Echo)

1. Solo Echo still green (capture + Land) — Rhino G1 / [mist-rhino-mvp-scenarios.md](mist-rhino-mvp-scenarios.md)
2. **Case 1** happy path (two machines, one vault)
3. **Case 3** permissions
4. **Case 2** concurrent
5. **Case 5** push appearance UX (`/api/ooo/mist/push`)
6. Cases **4, 7, 9, 10** as edge suite
7. Cases **6 / 8** only after second host or Fork API is ready

---

## Echo Mist joint-test runbook

**Gate name:** Mist G1 (Rhino↔Rhino)  
**Depends on:** [Phase 4](esi-test-ooo-hosting-plan.md#phase-4--collaborators--forks-exact-memory-online) · pilot [Gate 5.6](pilot-readiness-tests.md)  
**Also:** [mist-rhino-mvp-scenarios.md](mist-rhino-mvp-scenarios.md#1-echo-mvp-rhino--first-ship)

### Preconditions

- [ ] Solo Echo G1 green on both machines (OooConnect + capture + Land)
- [ ] Hosted Core health OK; esi-test `/api/ooo/session` returns `ready` + **v2** `core_token` for **both** users
- [ ] Session includes `mist_vault_grants` with the shared `vault_id` + role for B
- [ ] Owner can invite via Esi project collaborators API/UI
- [ ] Contributor submit to `tl_main` returns **403**; branch submit **201**
- [ ] Owner can submit integration / set `main`
- [ ] `GET /api/ooo/mist/push?vault_id=…&since=…` returns `has_new` after owner merge (poll MVP; Rhino toast optional)

### Joint-test script (Case 1)

<a id="joint-test-script-case-1"></a>

| Step | Actor | Action | Expect |
|------|-------|--------|--------|
| 0 | Owner | Echo Setup + OooConnect; solo capture ≥3 moments on `tl_main` | Solo Chronicle OK |
| 1 | Owner | Invite User B as **contributor** | `project_collaborators` row |
| 2 | B | Sign in → session → OooConnect **same** project | Same `vault_id`; `mist_vault_grants` includes vault; Chronicle matches |
| 3 | B | Edit → submit to **branch** (`tl_collab_*`) | 201; `tl_main` unchanged |
| 4 | B | Propose merge (Merge room / PR) | Owner sees proposal + collaborator identity |
| 5 | B | Attempt submit / set `tl_main` directly | **403** (Case 3) |
| 6 | Owner | Accept → submit integration on `tl_main` | New `main` head |
| 7 | A + B | Poll `GET /api/ooo/mist/push?vault_id=…&since=…` | `has_new: true` / `someone_pushed` (Case 5) |
| 8 | Both | Land or refresh Chronicle | Geometry matches new `main` without re-import |

### Log fields

| Field | Example |
|-------|---------|
| `vault_id` | `proj_…` |
| `esi_project_id` | UUID |
| Owner / B user ids | |
| Case ids run | `1,3,5` |
| `core_token` version | v2 |
| Push poll `has_new` | true/false |
| Pass/fail | |
| Notes | fork id if Case 2 |

### Joint-test status

| Item | Status | Evidence |
|------|--------|----------|
| Doc + case matrix | **Done** | this file |
| v2 Core token + vault grants | **Pass** (automated) | `new/esi/tests/unit/core-token.test.ts` — 4/4 |
| Core ACL Case 3 (contributor ≠ `tl_main`) | **Pass** (automated) | `ooo-api` `mist_v2_enforces_vault_and_role` + `owner_can_set_main` |
| `GET /api/ooo/mist/push` poll MVP | **Built** | `new/esi/app/api/ooo/mist/push/route.ts` |
| Rhino toast on `has_new` | Pending | — |
| Deploy + migration live on esi-test | Pending | Phase 4 checklist |
| Full Mist G1 (Cases 1+3+5, two machines) | **Blocked** | Needs two signed-in hosts on hosted Core after deploy |

**Automated slice run (2026-07-09):**

| Suite | Result |
|-------|--------|
| `npm test -- tests/unit/core-token.test.ts` (esi) | 4 passed |
| `cargo test -p ooo-api mist_` + `owner_can_set_main` | 2 passed |

Case 3 role rules verified (Esi mint + Core verify). Case 1 / Case 5 end-to-end (invite → branch → owner merge → push on both vaults) remains blocked until esi-test Phase 4 is live with two machines.

Do not mark Mist G1 green on invite-only (Esi `project_collaborators` without Core ACL + push poll). Re-run the full script after deploy and flip the two-machine row.
