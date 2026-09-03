# Echo device lease (Law 8) for every host

This is the **parking permit** (device lease) for Dood, Desk, and every CAD host until a later contract replaces it.

It is not Rhino-only and not Desk-only. A new CAD adapter, Autodesk product, Blender addon, Raspberry Pi daemon, or robotics simulator **must** use this parking permit. Do not invent a second login, a per-model token, or a GoTrue-refresh loop as the long-lived session.

## Rule

1. First browser link (Desk or Dood) issues `POST /api/echo/device-lease` with a live GoTrue JWT.
2. Store `deviceId`, `deviceLeaseToken`, `deviceLeaseExpiresAt` in `~/.esi/profiles/{esi-test|tryesi}.json`.
3. Every later Esi call sends `x-echo-device-lease`. Remint Core from `GET /api/ooo/session`.
4. Skip GoTrue refresh while the lease is live.
5. Prompt Sign in only when the lease is missing or the server says it is revoked or billing-dead.
6. Network failure is retry later, still signed in.
7. Do not sync `~/.esi` across machines. One lease per device per host profile.

Website login stays GoTrue. CAD / device identity is the AWS lease (`echo_device_leases` on RDS).

Canonical constants: `new/esi/lib/echo/echo-session-contract.ts` (contract `1.5.0+`).
.NET: `Ooo.Client.EsiPlatformClient` (Rhino + Revit share this).
JS: `echo-device-lease.js` (CEP, Electron, Node).
Python: `echo_device_lease.py` (Blender, Pi, Isaac, Andy, headless).

## Hosts this already covers (built or planned)

| Surface | ToolRef / kind | Client |
|---------|----------------|--------|
| Desk | `esi` / desktop | Electron renderer + main |
| Rhino / Grasshopper | `rhino`, `grasshopper` | Ooo.Client |
| Revit | `revit` | Ooo.Client |
| Illustrator / InDesign | `illustrator`, `indesign` | CEP + this JS |
| AutoCAD, Civil 3D, Maya, 3ds Max, Fusion, Inventor, Navisworks | Autodesk ToolRefs | Ooo.Client or this JS/Python when built |
| Blender | `blender` | Python |
| SketchUp, Archicad, Vectorworks, SolidWorks, CATIA, NX, Creo, Onshape | CAD ToolRefs | same lease when built |
| Raspberry Pi | deviceKind `raspberrypi` | Python |
| Andy / Isaac robotics sim | `andy`, `isaac` | Python |

New host: register a ToolRef in `CadHostTool` / `cad-host.ts`, then call this lease API. Geometry capture can ship later. Auth must not wait.

## Do not

- Rotate GoTrue on every capture or poll tick.
- Treat renderer `localStorage` as source of truth.
- Give Echo, ORWD, Mist, Inum, or Trace a separate login.
- Erase the lease on plugin install or Desk OTA.
