# ADR-016: Echo Sheet, Knife, Seal, Compare (and Fork / Zip)

**Status:** Accepted (product language + Echo roadmap)  
**Date:** 2026-07-15  
**Related:** [ADR-012](012-vault-binding-and-esi.md) · [echo-host-contract](../echo-host-contract.md) · [echo-zip](../echo-zip.md) · [design-family-model](../design-family-model.md) · [glossary](../glossary.md)

## Context

Echo needs calm Rhino UX for milestones, side-by-side looking, same-vault explore in a new window, and portable forks. Naming collided with a future **Trace** model (trace-paper). Continuous capture already records moments; we must not invent a second Git-style save system.

## Decision

### Locked product words (Echo)

| Word | Meaning |
|------|---------|
| **Sheet** | One CAD file under a vault (e.g. one `.3dm`). Not called Trace. A vault may hold many sheets. |
| **Vault** | Container of sheets (`project_id` / `vault_id`). Esi UI may say Project. OooConnect binds the current sheet to an existing vault or a new one. |
| **Moment** | Automatic history row from capture (`OooConnect`). |
| **Seal** | Optional named milestone on a tip/moment. Does not stop capture. |
| **Knife** | Same vault: cut at a tip/seal, open **new host window** with geometry, soft link until Zip. |
| **Fork** | New vault (own or foreign). Never hollow. Foreign requires license accept + dual credit. |
| **Zip** | Rejoin / marry child line into parent (Merge ↑ / Esi Zip propose). |
| **Compare** | Looking vs Working. Same sheet: any moment or Seal vs tip (one viewport + labels). Knifed child: Looking can be parent tip; second Rhino window is the other viewport. Looking is read-only. |
| **Trace** | Echo-family host model (trace-paper overlay). Not a file. Not a vault. Not Knife. See [ADR-017](017-trace-paper-overlay.md). |

Mist **Checkpoint** stays live-collab durable publish. Solo Echo uses **Seal**.

### Invariants

1. **Knife** keeps the same `project_id`; creates/uses a child sheet + timeline; soft parent link until Zip.
2. **Fork** creates a new vault; **ForkPackage** is host-native (`host_tool`), never metadata-only.
3. **Open Exact**: fork/download success means tip geometry + Landable history on the matching CAD.
4. Continuous moments keep flowing; Seal is a layer on top.
5. All of the above ship as **Echo** product surfaces (Rhino panel/commands first; same verbs on Esi/Desktop).
6. **Geometry hard lock (Law 3.7):** Seal create, Knife, Zip, Fork package, StayOnMain, BranchMerge, BranchExplore never rebuild the canvas. Land only on explicit travel. Past tip for Knife/Fork requires Land first.

### Echo A→C (build into Echo)

| Phase | Ship |
|-------|------|
| **A** | Glossary lock; Seal tip; Compare moment↔Now (one viewport + Looking/Working labels); ForkPackage contract + foreign license gate; credit line on child project |
| **B** | Knife opens second Rhino + geometry at cut + soft-link UI; Zip = Merge ↑; Compare parent↔child; Seal nudges; Illustrator package path |
| **C** | Trace model overlays ([ADR-017](017-trace-paper-overlay.md)); multi-look Compare; Inum cross-open; entity custody highlights |

## Consequences

- History panel and Esi copy must say **Sheet / Knife / Seal / Compare / Fork / Zip**, not Trace-for-file.
- Rhino “Fork” button today (copy vault on Esi) stays **Fork**; same-vault new-window explore is **Knife** (new).
- Trace model work must not reuse Sheet/Knife vocabulary.

## Non-goals (Phase A)

- Git staging of objects
- Automatic Zip
- Cross-CAD open (Inum later)
- Renaming Mist Checkpoint to Seal
