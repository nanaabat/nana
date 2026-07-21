# Offline-first Echo + sync: acceptance matrix

Tracks Mist / Echo / MEMORY use-case IDs against delivery waves.
QA target: **esi-test** first, then p4x2q8 / tryesi on the release train.

Related: [ADR-005](decisions/005-offline-sync.md) · [ADR-006](decisions/006-concurrent-submit.md) · [mist-use-cases.md](mist-use-cases.md) · [MEMORY_USE_CASES.md](../connectors/ooo-for-rhino/docs/MEMORY_USE_CASES.md)

## Waves

| Wave | Delivers |
|------|----------|
| 0 | Spec lock (this matrix, ADRs Accepted) |
| 1 | Esi chronicle outbox + flush |
| 2 | Core-down capture journal + flush |
| 3 | ADR-005 Core sync push/pull/cursor |
| 4 | ADR-006 CONCURRENT_SUBMIT auto-fork |
| 5 | Durable Mist Phase 1 closeout |
| 6 | Live offline reconnect (F1/F3) |
| 7 | ESI Desk offline queue + P6 tip catch-up |
| 8 | Revit/Illustrator port + A3 adapter |

## Echo / solo / sync spine

| ID | Scenario | Wave | Test owner |
|----|----------|------|------------|
| S1 | Open document → main + own branch history | 5 | Rhino `OooSelfTest` / History |
| S2 | Edit offline → local Core append; sync when online | 1–3 | Rhino outbox + journal + Core sync tests |
| S3 | Commit / SyncMoment → Chronicle; teammate pull sees updates | 1 / 3 | ESI e2e + Rhino mirror |
| MEMORY#3 | Core offline at connect → journal → flush | 2 | Rhino capture journal self-test |
| Multi-machine | Echo Setup on B → pull/link → see A history | 1 / 3 | Manual esi-test + ADR-005 pull |

## Vault lifecycle

| ID | Scenario | Wave | Test owner |
|----|----------|------|------------|
| V1 | Owner creates vault → Esi + Core + genesis | 5 | ESI + Rhino OooConnect |
| V2 | Invite ≤5; 6th rejected | 5 | ESI collaborator API |
| V3 | Accept invite → v2 token vault grant | 5 | ESI + Core auth |
| V4 | Link local folder to vault | 5 | ESI Desk / Rhino anchor |
| V5 | Download / pull vault from Esi | 3 / 5 | ADR-005 pull + materialize |
| V6 | Many docs; invite vault-scoped; live per doc | 5 / 6 | ESI + Mist |
| V7 | Revoke / leave → grants drop; live eject | 5 / 6 | ESI + Mist keep-alive |

## Branch awareness

| ID | Scenario | Wave | Test owner |
|----|----------|------|------------|
| B1 | B pulls → lands on main head | 3 / 5 | Sync pull + Land |
| B2 | A commits → B sees branch tip | 3 / 5 | Tip fan-out |
| B3 | A opens B branch read-only | 5 | History peek / Land |
| B4 | Contributor cannot silent-write tl_main | 5 | Core `allow_set_main` |
| B5 | Owner / maintainer promotes branch → main | 5 | Promote API + Rhino |
| B6 | Concurrent commits → ADR-006 auto-fork | 4 | Core cargo + Rhino UX |

## Shared canvas / observe / failure

| ID | Scenario | Wave | Test owner |
|----|----------|------|------------|
| L1–L7 | Live session pilot rows | 6 | `OooMistSelfTest` + pilot checklist |
| O1–O3 | Observe-live | 6 | Mist presence / seat |
| F1 | Live diverges → reconnect | 6 | Mist seq resume |
| F2 | Same-node live + durable ConflictSet | 4 / 6 | ADR-006 + live CRDT |
| F3 | Offline mutator returns → resync / rejoin | 6 | Mist reconnect |
| F4 | Analytics never include mesh bytes | all | Analytics contract tests |

## CAD-agnostic / linked

| ID | Scenario | Wave | Test owner |
|----|----------|------|------------|
| C1 | Desk / web observer or preview | 7 | ESI Desk |
| C2 | No plugin: vault download + Chronicle | 5 | ESI web |
| C3 | Revit / Illustrator MistHostAdapter | 8 | Host connectors |
| P1–P5 | Linked parts / pool-first | 7 | ADR-015 |
| P6 | Promote main → tip signal; offline catch-up | 7 | Tip fan-out + connect |

## Desk (ESI)

| ID | Scenario | Wave | Test owner |
|----|----------|------|------------|
| Desk offline queue | `offline` → queued intents → flush | 7 | ESI sync client |

## Rhino MEMORY edges (sync-adjacent)

| # | Edge | Wave | Notes |
|---|------|------|-------|
| 1 | Save-As fork | 5 | Bundle with durable Mist |
| 2 | Two Rhino instances | 4 | Per-vault file instance lock + ADR-006 fork UX |
| 3 | Core offline journal | 2 | Primary Wave 2 deliverable |
| 5 | Batch upload | 3 | With blob sync |
| 6 | Block instances | 8 | `BlockDefinitionBlob` (`ooo-rhino-blockdef-v1`) |
| 7 | Attribute-only channel | 8 | Appearance + `user_text:*` channel |

## Locked defaults (from ADR-005)

- Solo linked vaults sync to Esi/canonical by default after Echo Setup + OooConnect.
- No hard offline cutoff in v1; warn after 7 days unpaid-blob backlog.
- Blob upload: `pool_has` + retry (no tus in first ship).
- Multi-user vaults: server/canonical log is authoritative.
- Hosts: Rhino first; Revit/Illustrator after Rhino green.
