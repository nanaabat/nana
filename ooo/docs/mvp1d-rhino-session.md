# MVP 1D — Land geometry (Rhino session)

Prerequisites: **1A**, **1B**, and **1C** passed on the same `.3dm` / project.

## Before Rhino

| Step | Action |
|------|--------|
| A | OOO Core running: `cargo run -p ooo-cli -- serve --port 8080` |
| B | Latest plugin deployed |
| C | `OOO_MVP1B=1`, Rhino restarted |
| D | `OooSelfTest` → ALL PASS (includes 1D reshape + Trim matrix) |

## 1D pass criteria

| # | Do | Pass |
|---|-----|------|
| 1D.1 | Box or extrusion — note shape in viewport | baseline |
| 1D.2 | **Trim** (or BooleanDifference) the solid | new `Trim:` / `BooleanDifference:` row; trimmed result appears |
| 1D.3 | Land on the row **before** the trim | **full untrimmed** shape back |
| 1D.4 | **Position** and **color** from 1B/1C still correct at that moment | eyeball |
| 1D.5 | **Return to latest** | trimmed state returns |
| 1D.6 | (Optional) **Fillet** or control-point edit on same object | `Reshape:` row → Land before → old shape |

**Stance:** *"Landing restores the actual shape — trim, extrude, all of it."*

## What gets captured (1D)

| Rhino action | OOO record |
|--------------|------------|
| Trim / Split / Boolean | Inputs **removed**, results **created** (new nodes + pool blobs) |
| Fillet / Offset / control-point edit (same GUID) | **Reshape:** or `geometry.modified` |
| Move after trim | Spatial only — shape from 1D row unchanged |

Land rebuilds geometry from the **Core pool** (`GeometryContentHash` on each entity). Command line may show `rebuilt N object(s) from the Core pool` after close-without-save recovery.

## Tips

- Trim removes input objects from the scene at that record — Land before trim brings them back and drops the trim result.
- If a reshape is missed, it is usually captured on the next idle tick or the following command end — watch for `Reshape:` in History.
- `OooTraceAppearance` is for color; for shape issues compare bbox/size before vs after Land.

## After 1D

Next: **[1E — Persist](mvp1e-rhino-session.md)** (quit Rhino → reopen → Land still exact).
