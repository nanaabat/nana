# MVP 1C — Land material (Rhino session)

Prerequisites: **MVP 1A** and **MVP 1B** passed on the same `.3dm` / project.

## Before Rhino

| Step | Action |
|------|--------|
| A | OOO Core running: `cargo run -p ooo-cli -- serve --port 8080` |
| B | Latest plugin deployed: `.\connectors\ooo-for-rhino\scripts\deploy-plugin.ps1` |
| C | **`OOO_MVP1B=1`** set (user env var), Rhino restarted |
| D | On load: command line says **MVP 1B/1C (Land on)** |
| E | `OooSelfTest` → ALL PASS (includes material invariants) |

## 1C pass criteria

| # | Do | Pass |
|---|-----|------|
| 1C.1 | `OooConnect` on a model with at least one solid | connected |
| 1C.2 | Move an object (1B sanity) | spatial row in History |
| 1C.3 | Change **object color** (Properties panel → Object color) | new row: `Appearance: …` |
| 1C.4 | Land on the row **before** the color change | old color back |
| 1C.5 | Object **position** still matches that earlier moment (move from 1C.2 intact) | eyeball / measure |
| 1C.6 | **Return to latest** | green/new color + latest position |
| 1C.7 | (Optional) Assign a **render material** (Rhino PBR), land before assignment | prior look restored |
| 1C.8 | (Optional) Change **layer color**, land before layer row | layer + ByLayer objects match |

**Stance:** *"Landing restores how things looked, not just where they were."*

## What gets captured (1C)

| Change | How OOO sees it |
|--------|-----------------|
| Object display color / color source | `Appearance:` row (panel or post-command reconcile) |
| Render material assignment | Same row; full material blob in Core pool |
| Layer color / layer render material | `Appearance: layer …` on a layer node |
| New object born with a color | Same create row also carries appearance deltas |

Land applies display attributes first, then render materials. Command line shows:

`OOO Land appearance [node_…]: timeline · …` or `←pre-appearance-default` when scrubbing before any Appearance row.

## Tips

- Appearance edits often happen in the **Properties** or **Layers** panel — no Rhino command name required; OOO observes attribute changes on idle.
- Scrubbing **before** the first `Appearance:` row should show **ByLayer / default** look, not a color from a later moment (no bleed).
- Use `OooTraceAppearance` if a color looks wrong after Land — it prints timeline vs live state.

## After 1C

Next: **[1D — Land geometry](mvp1d-rhino-session.md)** (trim, extrude, reshape — shape restores on Land).
