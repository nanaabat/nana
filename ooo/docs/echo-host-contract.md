# Echo host contract — any CAD tool

Echo is **not Rhino-only**. Every CAD connector that captures design process must speak the same Echo contract so ORWD can train one CAD pattern database per vault.

Related: [orwd-cad-suggestions.md](orwd-cad-suggestions.md) · [protocol.md](protocol.md) · [adapters/rhino.md](adapters/rhino.md) · [adapters/illustrator.md](adapters/illustrator.md)

---

## Rule

> Connectors own the ToolRef. Core and Esi never invent `rhino` as a default for CAD events.

| Layer | Responsibility |
|-------|----------------|
| Connector | Set `HostTool` / `provenance.tool` / `source_tool` to its ToolRef |
| OOO Core | Store records + geometry pool keyed by project; tool is provenance |
| Esi chronicle | Persist `ooo_events.source_tool` + payload `change_classes` / `channels` |
| ORWD | Train `tool:ChangeClass:channel` tokens into `ooo_orwd_*` |

---

## Required Echo fields per CAD event

| Field | Example | Why |
|-------|---------|-----|
| `source_tool` / `HostTool` | `revit`, `illustrator` | ORWD token prefix + suggest filter |
| `change_unit_label` | `Move (2 objects)` | v0 label learning + History UI |
| `change_classes[]` | `MOVED`, `CREATED` | v1 CAD learning |
| `channels[]` | `spatial`, `geometry` | v1 CAD learning |
| `client_event_id` / `record_id` | Core record id | Evidence + idempotent sync |

Optional later: descriptor fingerprint for embedding-v2 (still no raw mesh in Esi).

---

## ToolRefs (canonical)

Registered aliases live in:

- Esi: `new/esi/lib/ooo/cad-host.ts`
- Shared .NET client: `Ooo.Client.CadHostTool`
- Schema: `schemas/common.json` → `ToolRef`

Known today: `rhino`, `revit`, `grasshopper`, `illustrator`, `indesign`, `autocad`, `civil3d`, `maya`, `max`, `fusion`, `inventor`, `navisworks`, `solidworks`, `blender`, `sketchup`, `archicad`, `vectorworks`, `catia`, `nx`, `creo`, `onshape`, `houdini`, `cinema4d`, `andy`, `isaac`, plus `esi` for platform rows.

New hosts: add a ToolRef alias, then use the **same device lease** (`ooo/connectors/shared/`). Geometry capture can wait. Auth cannot. Raspberry Pi and robots are `deviceKind` values, not ToolRefs.

---

## Sync path (shared)

```
Host capture → RecordBuilder (tool=ToolRef)
  → Core submit
  → HistoryEntry { HostTool, ChangeClasses, Channels }
  → POST /api/projects/{id}/ooo/events  (source_tool = HostTool)
  → PublicChronicleFrame.tool / changeClasses / channels
  → ORWD train + suggest?tool=ToolRef
```

Rhino is the first shipping connector; Revit / Illustrator / others plug into the same path.

---

## Esi session (Law 8 - all CAD hosts)

> **Idle is not logout.** One device lease per machine per host profile. No expiration prompts during modeling. Models inherit the session. This is the default for every CAD, Autodesk product, Blender, Raspberry Pi, robotics simulator, and any future host until a later contract replaces it.

| Step | Endpoint / file | Requirement |
|------|-----------------|-------------|
| First link | Desk browser handoff or Echo Setup | Issue `POST /api/echo/device-lease` while a GoTrue JWT is still valid |
| Store | `~/.esi/profiles/{esi-test\|tryesi}.json` + Desk OS-backed copy | `deviceLeaseToken`, `deviceId`, `appUrl`. esi-test and tryesi side by side |
| CAD session | `x-echo-device-lease` | Remint Core / `/api/ooo/session` from the lease. Do not rotate GoTrue while the lease is live. Same header on Blender, Pi, Autodesk, and sims. |
| Models | `GET /api/ooo/session` | Entitlements + one `core_token`. Echo / ORWD / Mist / Inum / Trace are not separate logins |
| Setup / OTA | Plugin zip, Desk installer | Install bits only. Do not erase the lease |
| Failure | Panel / command | Browser Sign in only when the lease is missing or revoked |

Do not sync `~/.esi` across laptops. Website login stays GoTrue.

Canonical TypeScript constants: `new/esi/lib/echo/echo-session-contract.ts`. Portable clients: `ooo/connectors/shared/`. Law text: `ooo/docs/ooo-laws.md` Law 8.
