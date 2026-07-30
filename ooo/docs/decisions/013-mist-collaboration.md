# ADR-013: Mist Collaboration Layer

**Status:** Accepted  
**Date:** 2026-07-13  
**Relates:** [ADR-005](005-offline-sync.md), [ADR-006](006-concurrent-submit.md), [ADR-012](012-vault-binding-and-esi.md), [014](014-mist-live-session.md), [mist-model.md](../mist-model.md)

## Context

Mist is marketed as Echo’s collaboration layer (“live on one vault”), but the engine path today is async: shared `vault_id`, chronicle ingest, branch-first writes, and proposed fork-on-conflict (ADR-006). Mist v2 Core tokens and role gates exist in code but session minting still defaults to v1 (no vault ACL). Team sync is Tier 3 in ADR-012 and was unfinished ACL/live.

We need a single decision that:

1. Keeps Mist as a **layer on Echo**, not a second store.
2. Separates **durable** collab (invite, ACL, branches, commit) from **ephemeral** collab (live canvas).
3. Supports CAD tools and Desk without host-specific Core logic.
4. Matches beta: invite up to 5 per vault; max 2 live mutators + observe.

## Decision

### Mist layers on Echo / OOO

| Concern | Owner |
|---------|--------|
| Geometry memory, records, timelines, Land | OOO Core (unchanged laws) |
| Vault ACL claims, invites, Chronicle UX, promote main | Esi |
| Host capture / restore / overlays | Connectors + Mist Host Adapter |
| Live session seats + op broadcast | Mist Live (Core sibling service or module; [ADR-014](014-mist-live-session.md)) |

Mist does **not** fork the geometry pool or invent a parallel chronicle.

### Durable Mist (Phase 1) before Live (Phase 3)

Ship order is mandatory:

1. Invite + collaborator cap + **v2 Mist tokens** with vault grants from `project_collaborators` + owner links.
2. Collaborators pull / link the same vault; branch tip visibility; contributors cannot silent-write `tl_main`.
3. Presence / observe patches (Phase 2).
4. Shared canvas live session (Phase 3 per ADR-014).

### Main ownership

Only **owner** and **maintainer** may advance or set `tl_main` (`allow_set_main`). Contributors write branches only. Live checkpoints choose a timeline subject to the same rules.

### Concurrent durable submits

ADR-006 remains the law for **committed** concurrent appends (auto-fork). Live CRDT (ADR-014) applies only inside an open live session and does not weaken ADR-006 at commit time.

### CAD-agnostic protocol

Core and Mist Live speak host-neutral ops and records. Each host implements a Mist Host Adapter. Rhino is first; Desk may observe or mutate later without Core changes.

### Language

Engine and ADR docs use **document** for a vault member file. Avoid “trace” for chronology (see mist-model glossary).

## Consequences

**Positive**

- Marketing “live” can be implemented without breaking append-only memory.
- ACL spine unblocks Gate 5 (hosted Core collaborator ACL) independently of CRDT risk.
- Same model works with or without CAD (Desk / web observer).

**Negative**

- Two subsystems (durable + live) must stay clearly named in UX (“Commit” vs “Live”).
- Docs and product pages must drop “unlimited live co-edit” implications.

## Alternatives considered

| Alternative | Rejected because |
|-------------|------------------|
| Live-only Mist (no branch commit) | Loses memory ladder; crashes discard work |
| File locking PDM | Blocks parallel exploration; rejected in ADR-006 |
| Unlimited simultaneous canvas mutators | Beta complexity; seat model starts at 2 |
| Mist as separate product / store | Fractures Echo Chronicle; contradicts product copy |

## Phase 1 implementation checklist

- [x] Esi plan limit `maxCollaborators` (beta = 5); enforce on collaborator upsert
- [x] `buildOooSessionPayload` mints `mintOooCoreTokenV2` with grants for owned + collaborating vaults
- [x] `listVaultLinksForUser` includes collaborator projects (not owner-only)
- [x] Rhino adapter doc: pull/link + branch tip visibility + Mist Phase 1/3 table ([adapters/rhino.md](../adapters/rhino.md))
- [x] Update [esi-ooo-connect-plan.md](../esi-ooo-connect-plan.md) status rows
- [x] Rhino History UI: teammate branch tips + promote main (plugin work)
