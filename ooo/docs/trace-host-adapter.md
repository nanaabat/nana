# Trace Host Adapter

CAD-agnostic bridge for the Trace pad (push / flip / dim / carry).

See [trace-model.md](trace-model.md) · [ADR-017](decisions/017-trace-paper-overlay.md).

---

## Responsibility split

| Layer | Does |
|-------|------|
| **OOO Connector** | Auth, pool get, optional Land for page sources |
| **Trace pad client** | GET/PUT stack; push; flip; carry-forward |
| **Host adapter** | Dim display conduit; focus editability; bake Carry |

---

## Interface (normative sketch)

```
TraceHostAdapter {
  hostKind: "rhino" | "revit" | "illustrator" | "desk" | "other"
  vaultId: string
  workingSheetId: string

  loadPad() -> TraceStack
  pushPage(label?: string, source?: LookingSource) -> TraceStack
  flip(delta: int) -> TraceStack          // -1 older, +1 newer
  flipTo(focusIndex: int) -> TraceStack
  carryForward(fromPageId: string) -> TraceStack

  rebuildDimDisplay() -> void
  setTraceEnabled(enabled: bool) -> void
}
```

---

## Display rules

1. Pages below focus use **ghost / dim conduit**, non-selectable.
2. Focus page = Working ink (full strength).
3. Rebuild is pool-first when sources have hashes.
4. Carry: host bakes source into focus, then Core marks `carried_forward`.

---

## Rhino (first adapter)

| Command | Role |
|---------|------|
| `OooTrace` | Status + ensure pad |
| `OooTracePush` | New page on top |
| `OooTraceFlip` | Flip focus |
| `OooTraceCarry` | Carry forward from a dim page |

Local: `OOO_TRACE=1` or `trace-setup.json`. Gate: `trace_overlay` + ring.

---

## Core routes

| Method | Path |
|--------|------|
| GET/PUT | `/v1/projects/{id}/sheets/{sheet}/trace-stack` |
| POST | `.../trace-stack/push` |
| POST | `.../trace-stack/flip` |
| POST | `.../trace-stack/carry-forward` |

---

## Analytics

Allowed: `trace.push`, `trace.flip`, `trace.carry` (ids + kinds).  
Forbidden: mesh bytes.
