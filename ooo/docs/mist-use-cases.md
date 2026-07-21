# Mist use-case catalog

Acceptance scenarios for Mist. Eng docs use **document** for a vault member file. Mirror of the product story in [mist-model.md](mist-model.md).

IDs are stable for tests and Ops todos.

---

## Vault lifecycle

| ID | Scenario | Phase |
|----|----------|-------|
| V1 | Owner A creates vault → Esi project + Core project + optional genesis | 1 |
| V2 | A invites up to 5 collaborators (roles: maintainer / contributor / reviewer / viewer); 6th invite rejected | 1 |
| V3 | B accepts invite → `project_collaborators` row → next Core token is v2 with vault grant | 1 |
| V4 | B **links local folder** to vault (anchors on existing files) | 1 |
| V5 | B **downloads / pulls vault** from Esi (materialize docs + chronicle + anchors) | 1 |
| V6 | Vault holds many documents; invite is vault-scoped; live is per document | 1 / 3 |
| V7 | Revoke / leave → grants drop on next mint; active live seats force-ejected | 1 / 3 |

---

## Solo document (Echo baseline)

| ID | Scenario | Phase |
|----|----------|-------|
| S1 | Open document → see `main` + own branch history | 1 |
| S2 | Edit offline → local Core append; sync when online (ADR-005) | 1+ (Waves 1–3) |
| S3 | Commit / SyncMoment → Chronicle; teammate pull sees durable updates | 1 |

---

## Branch awareness (pre-live)

| ID | Scenario | Phase |
|----|----------|-------|
| B1 | B pulls document → lands on `main` head (or last Land) | 1 |
| B2 | A commits on `main` or her branch → B sees A’s **branch tip** update in History | 1 |
| B3 | A opens B’s branch read-only → peek / Land B’s tip | 1 |
| B4 | Contributor cannot silent-write `tl_main`; edits go to personal branch | 1 |
| B5 | Owner / maintainer promotes branch → main | 1 |
| B6 | Concurrent **commits** to same tip → ADR-006 auto-fork + reconcile UX | 1+ |

---

## Shared canvas (2 mutators)

| ID | Scenario | Phase |
|----|----------|-------|
| L1 | A starts Live on document (paid + role ≥ contributor + feature ring) | 3 |
| L2 | B joins as 2nd mutator | 3 |
| L3 | Both mutate same canvas via MistOps | 3 |
| L4 | Either checkpoint-commits mid-session → durable record on chosen branch; live continues | 3 |
| L5 | Either ends live → optional final commit; observers disconnect | 3 |
| L6 | Third person C joins → **observe-live** only | 3 |
| L7 | Mutator crash → seat lease expiry → remaining continues; peer reclaim or observe | 3 |
| L8 | Future: different CAD hosts in same session via adapters | 4 |

---

## Observe-live

| ID | Scenario | Phase |
|----|----------|-------|
| O1 | Observer sees cursors / selection / tip updates; cannot edit; can scrub Chronicle | 2 / 3 |
| O2 | Observer snapshot-commits live tip to own branch without becoming mutator | 3 |
| O3 | Observer requests mutator seat → queue / approval when a seat frees | 3 |

---

## Failure / conflict / trust

| ID | Scenario | Phase |
|----|----------|-------|
| F1 | Live diverges → reconnect from checkpoint + ops; else durable head + notify | 3 |
| F2 | Same node channel in live → CRDT / LWW per ADR-014; on commit, ConflictSet / ADR-006 still applies | 3 |
| F3 | Offline mutator returns → resync if session open; else durable + rejoin offer | 3 |
| F4 | Analytics never include mesh bytes | all |

---

## CAD-agnostic / without CAD

| ID | Scenario | Phase |
|----|----------|-------|
| C1 | Desk / web: open document as observer or preview mutator (same session protocol) | 3 / 4 |
| C2 | No host plugin: download vault, Chronicle on Esi, promote main on web; live needs mutator-capable client | 1 |
| C3 | Revit / Illustrator: implement MistHostAdapter only; Core + Live unchanged | 4 |

---

---

## Linked parts and teammate Echo (ADR-015)

| ID | Scenario | Phase |
|----|----------|-------|
| P1 | Shell links Building 1 document; shell stays light; tip shows namespaced part nodes | 5 |
| P2 | A edits part on canvas; B’s shell updates without copying A’s full `.3dm` | 5 |
| P3 | B opens A’s **branch** → Land at A’s tip (up to date after A’s checkpoint/commit) | 1 / 5 |
| P4 | B scrubs older records on A’s timeline → pool realizes prior hashes | 1 / 5 |
| P5 | Geometry never duplicated into MistOps or analytics; only `content_hash` | all |
| P6 | Promote/marry to **main** → tip signal → connected hosts soft-refresh; offline catch-up on connect | 5 |

---

## Phase 1 exit criteria

A invites B (≤5); B pulls or links; A commits; B sees update on main/branch; B edits on own branch; A sees B’s branch tip; contributor cannot overwrite main silently (V2, V3, V5, B1–B5).

---

## Rhino Mist test checklist (pilot)

Both machines: same vault (OooConnect), same Core host, `mist_live` on if Esi gated. Live room id is **`primary`** (override with `OOO_MIST_DOCUMENT_ID`).

| Step | Who | Action | Expect |
|------|-----|--------|--------|
| 0 | any | `OooMistSelfTest` | PASS presence, create/get live, pool+ops, end |
| 1 | A | History → **Start live** | Session id in status; WS connected |
| 2 | B | History → **Join live** | Joins as 2nd mutator (or observe if seats full) |
| 3 | A | Move object | B sees pose (WS or **Live poll**) |
| 4 | A | Create / reshape | B gets `node.add` / geometry; tint if B observe |
| 5 | C | Join live | Observe only if 2 mutators already |
| 6 | C | **Claim seat** after A **Leave** | Becomes mutator |
| 7 | B | **Snap / Checkpoint** as observe | Personal branch tip; Chronicle |
| 8 | A | Appearance change | B applies `material.set` |
| 9 | either | Zip / Promote / Merge while live | Blocked |
| 10 | owner | Revoke collaborator on Esi | Peer's keep-alive clears live |
| 11 | A | **End live** (owner/maintainer) | Session closed for all |

Refine as you go: note failures as Ops issues (`record_issue_care`).
