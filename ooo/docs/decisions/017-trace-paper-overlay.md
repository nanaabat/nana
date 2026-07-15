# ADR-017: Trace (trace-paper pad) host model

**Status:** Accepted (product language + architecture)  
**Date:** 2026-07-15  
**Related:** [ADR-016](016-echo-sheet-knife-seal-compare.md) · [ADR-003](003-content-addressed-geometry-pool.md) · [ADR-012](012-vault-binding-and-esi.md) · [trace-model](../trace-model.md) · [glossary](../glossary.md)

## Context

Architects work with **trace paper**: translucent sheets stacked so the drawing below shows through, dim, until you decide to carry lines forward. Echo has **Compare** (Looking vs Working) and **Knife** (new window). Neither is a flipable pad of dim pages on the same viewport.

ADR-016 reserved **Trace** and forbade using “trace” for CAD files (those are **Sheets**). Legacy Esi bundle tier `"trace"` is unrelated.

## Decision

### What Trace is

| Word | Meaning |
|------|---------|
| **Trace** | Independent **product SKU** (`trace`): trace-paper **pad** of pages on a Working sheet. |
| **Page** | One entry in the pad (blank or Looking source). |
| **Focus** | Current page (editable). |
| **Dim** | Pages below focus: faded, read-only. |
| **Carry forward** | Promote a dim page’s geometry into the focus page. |
| **Flip** | Change focus among pages. |
| **Push** | Add a new page on top (classic new trace sheet). |

Trace is **not** a Sheet, vault, Knife window, Mist shell, or second geometry store.

### Product shape

1. **Fifth host-model SKU** with Echo, ORWD, Mist, Inum. Solo Trace is valid; any combo is valid.
2. Trace does **not** require Echo. Echo enriches Moment/Seal page sources.
3. Capability: `trace_overlay`. Module: `OOO-TRACE-1`. Ring: `trace_overlay`.
4. Geometry is **pool-first**. Host display cache is not a Trace archive.

### Invariants

1. Only the **focus** page is editable while Trace is active. Dim pages are Looking.
2. Pad is scoped to `(vault_id, working_sheet_id)`. No new vault or sheet from Flip/Push.
3. Carry forward does not Zip or Fork. It bakes into focus (host) and marks intent in Core.
4. Do not reuse Sheet / Knife vocabulary.
5. Compare remains a separate verb (usually with Echo). Trace may sit beside it in a combo.

### Phased delivery

| Phase | Ship |
|-------|------|
| **A** | Pad + push/flip/carry APIs; Rhino commands; dim rules; carry marks intent |
| **B** | Ghost dim realize from sources; geometry bake on Carry; Esi chrome |
| **C** | Trace + Compare; custody highlights; limited Inum underlay |

## Consequences

- Switcher: **Trace 0.1 · Overlay**; combos like `trace`, `echo_trace`, `all`.
- Echo Phase C overlay work points here.
- Legacy bundle-tier `"trace"` stays a separate codename until renamed.

## Non-goals (Phase A)

- Full ghost mesh for every dim page
- Automatic Zip
- Replacing Compare
- Mesh bytes in Trace ops or analytics
