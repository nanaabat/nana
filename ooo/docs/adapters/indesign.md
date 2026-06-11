# InDesign Adapter

**ToolRef:** `indesign`  
**Native ref format:** `indesign:{uuid}` (per frame, spread item — TBD in implementation)  
**Phase:** 4 — after Illustrator  
**Part of:** First GSD test cohort (with Rhino + Illustrator)

Layout memory for boards, pin-ups, and spreads.

---

## GSD role

The **pin-up** is InDesign. Students iterate spreads all semester. Today those iterations are lost PDFs. Esi makes layout history travelable.

**Stance:**

> *"I can travel through the complete history of my InDesign layout — and land on any pin-up exactly as it was."*

---

## Entity mapping (draft)

| InDesign | OOO |
|----------|-----|
| Text frame / image frame | `SpatialEntity`, spatial deltas primary |
| Placed graphic | relation `references` → Illustrator or raster |
| Spread / page | `kind: Spread`, hierarchy via `contains` |
| Paragraph / character style | material / attribute delta |

**Geometry:** Bounds + transforms dominate. Full mesh pool rarely needed.

---

## Project link

Same `project_id` as Rhino + Illustrator for one studio project.

```
Rhino model  ──references──►  Illustrator diagram  ──placed in──►  InDesign spread
         \_______________________ OOO project memory _______________________/
```

---

## MVP 1 scope (A0)

- Frame move / resize / delete records
- Image swap records (relation + material)
- Spread structure changes
- History + restore in Esi for InDesign
- Pull → exact layout state

**Out of scope v1:** Collaborative InDesign Cloud live co-edit (MVP 4 team story).

---

## Build after

1. Rhino MVP 1  
2. Grasshopper  
3. Illustrator MVP 1  

See [GSD Story](../gsd-story.md).
