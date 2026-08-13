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

Known today: `rhino`, `revit`, `grasshopper`, `illustrator`, `indesign`, `autocad`, `solidworks`, `blender`, `sketchup`, `archicad`, `vectorworks`, plus `esi` for platform rows.

New hosts: add alias + adapter doc; reuse the same sync + ORWD APIs.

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

## Esi session (Law 8 — all CAD hosts)

> **No expiration prompts.** Connectors renew `accessToken` silently via `refreshToken`; students never see “session expired” during normal modeling.

| Step | Endpoint / file | Requirement |
|------|-----------------|-------------|
| Setup | `~/.esi/config.json` + `profiles/{id}.json` | Must include `refreshToken`; keep esi-test and tryesi side by side |
| Lock | `profiles/{id}.refresh.lock` | Exclusive lock, then re-read that profile, then POST |
| Proactive | JWT `exp` | Refresh if expiring within 10 minutes |
| Reactive | `POST /api/desktop/auth/refresh` | On `401` from `/api/ooo/session`, retry once |
| Server | reuse ledger | Predecessor refresh returns the same new pair; do not call GoTrue again |
| Persist | atomic write | Temp + replace `profiles/{id}.json`; `config.json` only if that host is active |
| Failure | Panel / command | Only then ask to re-run Echo Setup from `/echo` |

Apply `echo_desktop_refresh_reuse` on **both** Supabase projects. Do not sync `~/.esi` across laptops.

Canonical TypeScript constants: `new/esi/lib/echo/echo-session-contract.ts`.
