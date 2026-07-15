# Trace beta entitlements

Trace is an **independent** OOO product SKU (`trace`): trace-paper **pad** (push / flip / dim / carry forward). Solo or any combo with Echo / ORWD / Mist / Inum.

See [ooo/docs/trace-model.md](../../../ooo/docs/trace-model.md) · [ADR-017](../../../ooo/docs/decisions/017-trace-paper-overlay.md).

## Gates (all required for pad UX)

| Gate | Mechanism |
|------|-----------|
| Module | `OOO-TRACE-1` (or `ESI_OOO_PRODUCT_SKUS` includes `trace`) |
| Capability | `trace_overlay` on the active host model |
| Feature ring | `trace_overlay` (default **staff**) |
| Local setup | `OOO_TRACE=1` or `~/.esi/trace-setup.json` |

Session: `session.trace.overlay_enabled`.

## Core

| Method | Path |
|--------|------|
| GET/PUT | `/v1/projects/{id}/sheets/{sheet}/trace-stack` |
| POST | `.../trace-stack/push` |
| POST | `.../trace-stack/flip` |
| POST | `.../trace-stack/carry-forward` |

Responses include `focus_index` and per-page `dimmed` / `is_focus` / `display_opacity`.

## Rhino (Phase A + B)

`OooTrace` · `OooTracePush` · `OooTraceFlip` · `OooTraceCarry`

- **Dim pages:** `pull-configuration` + `PoolGet` → ghosts on layer `OOO_TRACE_DIM` (not captured).
- **Carry forward:** ghosts bake into Working as chronicle **creates** with pool `content_hash` refs (no mesh in analytics).
- If geometry already matches Working (same node + hash), ghosts are skipped and Carry marks intent only.

## Note on legacy `"trace"` tier

Esi bundle-tier codename `"trace"` is **not** this product.
