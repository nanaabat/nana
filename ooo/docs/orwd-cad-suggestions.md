# ORWD CAD Suggestions from Echo Patterns

ORWD answers: *given this vault’s Echo past + present, what CAD move is likely next?*  
Echo + sync + ORWD training are **host-agnostic**: any CAD connector that speaks the Echo record/chronicle contract feeds the same training database.

Related: [forward-mvp-sub-stages.md](forward-mvp-sub-stages.md) · [echo-vs-forward.md](echo-vs-forward.md) · [echo-host-contract.md](echo-host-contract.md) · [../new/esi/docs/ooo-orwd-pattern-learning.md](../new/esi/docs/ooo-orwd-pattern-learning.md)

---

## Stance (MVP)

> On a vault with Echo history from any CAD host, ORWD returns CAD next-move candidates (tool-tagged, 2D or 3D) with evidence from past records, backed by a persisted pattern model in the ORWD training database — preview only, human gate to apply.

| Default | Rule |
|---------|------|
| One vault model | Patterns are per-project; tokens carry `tool` (`rhino` \| `revit` \| `illustrator` \| …) |
| Host-agnostic Echo | Connectors set `source_tool` / `HostTool` — never assume Rhino in Core/Esi |
| Preview only | No auto-apply on main; explore-branch apply is 2F+ |
| Store split | Geometry blobs on OOO Core; ORWD training blobs on Esi (`ooo_orwd_*`) |

---

## Pipeline

```
Any CAD host (Rhino, Revit, Illustrator, …)
  → Echo capture (same record + change_summary shape)
  → OOO Core records + geometry pool
  → Esi chronicle frames (tool, change_classes, channels)
  → Pattern model (v0 labels + v1 change-summary)
  → ooo_orwd_* training store
  → GET /api/projects/{id}/orwd/suggest?tool={ToolRef}
  → Host UI (preview CAD next moves)
```

---

## CAD candidate shape

Every suggest candidate includes:

| Field | Purpose |
|-------|---------|
| `label` / `rationale` | Human-readable next move |
| `evidence_record_ids` | Echo moments that justify the suggestion |
| `preview_only: true` | Human gate |
| `tool` | Host ToolRef that produced the pattern |
| `proposed_change_class` | `MOVED`, `CREATED`, … when known |
| `channels` | `spatial` / `geometry` / `material` / `relation` |
| `preview_hint` | Short CAD-oriented hint for the host panel |

---

## Learning lanes

| Lane | Input | Status |
|------|-------|--------|
| `bigram-v0` | Label action tokens | Shipped |
| `change-summary-v1` | `(tool, ChangeClass, channel)` transitions | Shipped |
| `embedding-v2` | Descriptor fingerprints (no raw mesh in Esi) | Later |
| `outcome-v3` | Accept/reject + Land examples | After 2F |

---

## Host contract (any CAD tool)

Same Echo sync + suggest API for every host. Each connector:

1. Sets `provenance.tool` / `HistoryEntry.HostTool` / `source_tool` to its ToolRef
2. Emits `change_summary` + channels on records
3. Syncs chronicle via the shared Esi events API
4. Calls `GET …/orwd/suggest?tool={ToolRef}` for host-filtered CAD candidates

Registry: Esi `lib/ooo/cad-host.ts` · shared client `Ooo.Client.CadHostTool` · schema `ToolRef` in `schemas/common.json`.
