# MVP 1A Live Test Prep

Gate and ritual for **1A — See** (history appears, Land off). Use this while building OOO and Esi together.

Related: [MVP 1 Sub-Stages](mvp1-sub-stages.md) · [ADR-011](decisions/011-selectable-engine-profiles.md) · [ADR-012](decisions/012-vault-binding-and-esi.md)

---

## What 1A proves

> *"I can see the story of my session as I work."*

| In scope | Out of scope |
|----------|--------------|
| Spatial capture (Move / Rotate / Scale) | Land (1B) |
| History list: time, label, actor | Material / geometry land |
| Append-only Chronicle | Engine switching UI |
| Vault bind on connect | Folder pair required |

---

## Architecture snapshot

```
GSD student                         Enterprise (no Esi)
     │                                      │
     ▼                                      ▼
Rhino + OOO connector              Rhino + OOO connector
     │                                      │
     ├─ Esi sign-in (optional)              ├─ no Esi
     ├─ OooConnect → vault anchor           ├─ OooConnect → vault anchor
     │                                      │
     ▼                                      ▼
ooo_endpoint = Esi cloud              ooo_endpoint = localhost
     │                                      │
     └──────────► OOO Core ◄───────────────┘
                  (Chronicle, Jump, Merge modules)
                       ▲
                  Esi wraps UX (Timeline, Time machine, Merge room)
```

**Engine profile for 1A:** pin `OOO-ECHO-r1`, protocol `1.0.0-mvp`. Multi-profile switching is ADR-011; not required to pass 1A.

---

## Relationship moment (not folder pair)

1. Open `.3dm` in Rhino.
2. Run **`OooConnect`** — creates or reuses `project_id`, writes `.ooo/config.json`, genesis, baseline.
3. Capture starts. **No** Esi web project required first. **No** Desktop folder pair.

If signed into Esi: connect also sets `ooo_endpoint` to Esi cloud and `esi_project_url` (when wired).

---

## Pre-flight (every test session)

### One command (recommended)

**Terminal A** — keep Core running:

```powershell
cd C:\Users\nanaa\OneDrive\Desktop\nana\ooo
cargo run -p ooo-cli -- serve --port 8080
```

**Terminal B** — preflight + build:

```powershell
cd C:\Users\nanaa\OneDrive\Desktop\nana\ooo
.\scripts\mvp1a-preflight.ps1 -BuildRhino
```

This checks: cargo, .NET SDK, Core health, MVP 0 replay/API tests, API smoke, and builds `Ooo.Rhino.rhp`.

### Manual checks

| Step | Command | Pass |
|------|---------|------|
| Core health | `http://127.0.0.1:8080/health` | `status: ok` |
| API smoke only | `.\scripts\mvp1a-api-smoke.ps1` | history ≥ 1 entry |
| Full MVP 0 | `.\scripts\mvp0-test-suite.ps1` | all green (stop `serve` first for CLI steps) |
| Install plugin | `_PlugInManager` → path from `connectors\ooo-for-rhino\scripts\install-hint.ps1` | loads without error |

### Rhino plugin

Build and install `Ooo.Rhino.rhp` (requires .NET SDK). See `connectors/ooo-for-rhino/README.md`.

**MVP 1A mode:** Land is **off** by default. Set `OOO_MVP1B=1` only when starting 1B.

**Vault anchor:** Save the `.3dm` before `OooConnect` so `.ooo/config.json` is written beside the file. Reopen file → auto-connect from anchor.

### Esi (when testing mirror path)

- Esi web running; **signed in**
- Green **OOO ready** strip under the header (`GET /api/ooo/session`)
- Open a vault → **Chronicle** section → **Engine** dropdown (Echo / Moment / Merge classic)
- Set `ESI_OOO_CORE_URL=http://127.0.0.1:8080` so session points at local Core
- Same `project_id` as vault anchor after Rhino connect (when wired)

---

## 1A pass criteria

| # | Test | Pass |
|---|------|------|
| 1A.1 | `OooConnect` succeeds; vault anchor written | project_id shown |
| 1A.2 | `OooShowHistory` opens panel | empty or prior rows |
| 1A.3 | 10× Move (or mix Move/Rotate/Scale) | 10 new history lines |
| 1A.4 | Labels readable (time, label, actor) | no Rhino lag |
| 1A.5 | No Land button / Land disabled | view only |
| 1A.6 | Refresh panel | matches API history |

**Stance (partial):** *"I can see the complete story of my model so far."*

---

## Dual checklist (OOO + Esi)

Run **OOO column** always. Run **Esi column** when cloud mirror is wired.

| Step | OOO MOS | Esi (when wired) |
|------|---------|------------------|
| Connect | `OooConnect` → local or cloud endpoint | Web project exists or auto-created; same id |
| Capture | 10 moves → 10 records | Web Timeline shows 10 entries |
| Idempotency | Reopen panel → same count | Refresh web → same count |
| Enterprise smoke | localhost only, no sign-in | web empty (expected) |

---

## Engine profiles (prep for later; not 1A gate)

Per ADR-011, users will switch **engine profiles** (like models):

- Each profile pins module behavior (Chronicle, Jump, Merge, …).
- Chronicle stays one log; switching changes **how** new work is captured and how Jump/Merge run.
- Example: Merge v1 vs Merge v2 both available when entitled; user picks in Merge room.

**1A:** single pin only. Tag records with `engine_profile_id` when implementable so profile switching is testable in 1B+.

---

## What not to do in 1A

- Do not require Esi sign-in for local MOS test.
- Do not require folder pair before capture.
- Do not block 1A on multi-engine UI.
- Do not proceed to 1B until 1A OOO column passes; Esi column should pass before inviting external testers.

---

## After 1A

Next: [1B — Land spatial](mvp1-sub-stages.md) — same dual checklist + Land exactness.

Engine switching UI: after 1F or in parallel with Esi Merge room; never at the cost of append-only Chronicle.
