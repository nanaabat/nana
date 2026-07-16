# Trace beta entitlements

Trace is an **independent** OOO product SKU and **its own host model** (`trace`):
trace-paper **pad** (push / flip / dim / carry forward).

Until you explicitly pair it, leave the switcher on **Solo Trace**. Pairing is selecting
a combo in the OOO model dropdown (e.g. `echo_trace`, `echo_orwd_trace`, `all`).

See [ooo/docs/trace-model.md](../../../ooo/docs/trace-model.md) · [ADR-017](../../../ooo/docs/decisions/017-trace-paper-overlay.md) · [ooo-host-models.md](../../../ooo/docs/ooo-host-models.md).

## Gates (all required for pad UX)

| Gate | Mechanism |
|------|-----------|
| Module | `OOO-TRACE-1` (or `ESI_OOO_PRODUCT_SKUS` includes `trace`) |
| Active host model | **Solo Trace** (`trace`) or any combo that includes `trace` |
| Capability | `trace_overlay` on that active model |
| Feature ring | `trace_overlay` (default **staff**) |
| Local setup (optional) | `OOO_TRACE=1` or `~/.esi/trace-setup.json` unlocks the Trace SKU on this PC when CAD sends `x-ooo-local-products`. It does **not** turn Trace on while Echo / Mist / ORWD Solo is selected. |

Session: `session.trace.overlay_enabled` follows the **active** host model only.

## How to test (Rhino)

1. Connect on esi-test as staff (ring).
2. In History → **OOO model**, pick **Trace** (Solo). Not Echo.
3. Use the Trace row: Trace pad → Push → Flip → Carry.
4. To pair later: switch to e.g. `Echo + Trace` so Land / Seals enrich Looking sources.

## Core

| Method | Path |
|--------|------|
| GET/PUT | `/v1/projects/{id}/sheets/{sheet}/trace-stack` |
| POST | `.../trace-stack/push` |
| POST | `.../trace-stack/flip` |
| POST | `.../trace-stack/carry-forward` |

Responses include `focus_index` and per-page `dimmed` / `is_focus` / `display_opacity`.

## Rhino

`OooTrace` · `OooTracePush` · `OooTraceFlip` · `OooTraceCarry` + History Trace row (visible only when Trace is in the active model).

- **Dim pages:** `pull-configuration` + `PoolGet` → ghosts on layer `OOO_TRACE_DIM` (not captured).
- **Carry forward:** ghosts bake into Working as chronicle **creates** with pool `content_hash` refs (no mesh in analytics).
- Leaving Trace for another Solo model clears dim ghosts.

## Note on legacy `"trace"` tier

Esi bundle-tier codename `"trace"` is **not** this product.
