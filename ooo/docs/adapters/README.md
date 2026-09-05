# OOO Adapters & Connectors

**Adapters** translate between native applications and the OOO protocol.  
**Connectors** are host plugins that bundle an adapter + memory UI (e.g. **OOO for Rhino**).

**Esi** is the hosted platform, not a plugin. See [Esi](esi.md) and [Platform Model](../platform-model.md).

**First test cohort:** GSD students on **Rhino + Illustrator + InDesign**.  
**Build order:** Rhino → Grasshopper → Illustrator → InDesign → Revit → …

See [GSD Story](../gsd-story.md).

## Connector build order

```
1. OOO for Rhino (connector)     ← build & test first (MVP 1)
2. OOO for Grasshopper           ← build second
3. OOO for Illustrator           ← first test cohort (2D)
4. OOO for InDesign              ← first test cohort (boards)
5. Revit, AutoCAD, …             ← follow
```

Firms may build their own connectors on the same protocol without using Esi.

## Registered adapters

| Build order | Adapter | Connector | Tool | Cohort | Status | Doc |
|-------------|---------|-----------|------|--------|--------|-----|
| **1** | rhino | OOO for Rhino | Rhino 7/8 | First test | **Active (A3 offline sync)** | [rhino.md](rhino.md) |
| **2** | grasshopper | OOO for Grasshopper | Grasshopper | First test | Planned | - |
| **3** | illustrator | Dood for Illustrator | Adobe Illustrator | First test | **Active (A0/A1 CEP: Seals, Land, path snapshots)** | [illustrator.md](illustrator.md) |
| **4** | indesign | OOO for InDesign | Adobe InDesign | First test | Planned | [indesign.md](indesign.md) |
| 5 | revit | OOO for Revit | Autodesk Revit | Later | **Active (A3 outbox/journal via Ooo.Client)** | - |
| 6 | autocad | - | AutoCAD | Later | Planned (same device lease) | - |
| 7 | blender | - | Blender | Later | Planned (Python lease client) | - |
| 8 | andy / isaac | - | Robotics sim | Later | Planned (Python lease client) | - |
| 9 | raspberrypi | - | Raspberry Pi device | Later | Planned (Python lease client, deviceKind) | - |

**Esi platform:** [esi.md](esi.md)

## Compliance levels

| Level | Capabilities |
|-------|--------------|
| **A0** | Spatial + material deltas; G0 bounds; pull restores exact state |
| **A1** | Geometry channel + canonical buffers; G1 descriptors |
| **A2** | Relations, instancing, macro-transactions |
| **A3** | Parametric G2, offline sync, reconciliation |

## Shared SDK

`ooo-sdk` (planned): API client, mesh/profile encoders, descriptor helpers, transaction buffer.

**Auth SDK (shipping now):** every connector uses the Echo device lease. See [shared/README.md](../../connectors/shared/README.md).
