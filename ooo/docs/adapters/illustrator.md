# Illustrator Adapter

**ToolRef:** `illustrator`  
**Native ref format:** `illustrator:{uuid}`  
**Phase:** Active A0/A1 (CEP Dood panel)  
**Part of:** First GSD test cohort (with Rhino + InDesign)

2D spatial memory for diagrams, linework, and analytical drawings.

---

## GSD role

Students export from Rhino, but diagrams live in Illustrator. Pin-up story is incomplete without diagram history.

**Stance:**

> "I can travel through the complete history of my Illustrator document - and land on any moment exactly as it was."

---

## Entity mapping

| Illustrator | OOO |
|-------------|-----|
| Path / compound path | `SpatialEntity`, class `curve` or `profile` |
| Layer | `kind: Layer`, relation `contains` (later) |
| Artboard | spatial frame / project scope |
| Fill / stroke | material delta (later) |
| Placed linked file | relation `references` (later) |

**Geometry:** path-point snapshots (`ooo-profile-v1` / `ooo-curve-v1` shape), not meshes.

---

## Project link

Same `project_id` as the Rhino model when the studio assignment shares one vault. Records are tagged `provenance.tool: illustrator`.

---

## Dood chrome (same as Rhino)

Default: **Dood + Seals + Seal + Land**. Tools (Connect, Refresh, Retry sync) stay under a disclosure. Click a Seal to open the moments that led to it. Seal never Lands. Land is the only canvas write.

Menu: **Window - Extensions - Dood**.

---

## MVP scope (A0 / A1)

- Path create / move / reshape / delete records
- History Seals list + moment drill
- Preview / Land / Latest via `pull-configuration`
- Path-point restore from the local geometry snapshot
- Offline journal under `%LOCALAPPDATA%/Ooo/capture-journal-illustrator/`

**Out of scope v1:** Live link to Rhino file geometry; effect stacks as parametric G2; Knife / Zip / Mist chrome.

---

## Build

CEP source: `ooo/connectors/ooo-for-adobe/illustrator-cep/`  
Student README: `ooo/connectors/ooo-for-adobe/illustrator/README.md`

See [GSD Story](../gsd-story.md).
