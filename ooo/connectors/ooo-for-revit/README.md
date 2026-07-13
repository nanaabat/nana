# OOO for Revit — MVP 1A / 1B

Revit connector for **Echo** (`OOO-ECHO-r1`): spatial capture, history panel, vault anchor, and **Land spatial** (MVP 1B).

## Quick start

**Terminal A — OOO Core**

```powershell
cd C:\Users\nanaa\OneDrive\Desktop\nana\ooo
cargo run -p ooo-cli -- serve --port 8080
```

**Terminal B — Build + install**

```powershell
cd C:\Users\nanaa\OneDrive\Desktop\nana\ooo\connectors\ooo-for-revit
.\scripts\build.ps1 -Install
```

**Revit**

1. Restart Revit (2024 by default; use `-RevitVersion 2025` if needed)
2. Open or create a `.rvt` — **save the file** so the vault anchor can be written
3. **OOO** tab → **Connect** (or run `OooConnect`)
4. **Show History** — open the history window
5. Move elements — history grows
6. **Land here** (when `OOO_MVP1B=1` or Esi is configured)

## MVP modes

| Mode | Land | How |
|------|------|-----|
| **1A** (default) | Off | History view only |
| **1B** | On | Set `OOO_MVP1B=1` before launching Revit |

## Environment

| Variable | Default | Purpose |
|----------|---------|---------|
| `OOO_API` | `http://127.0.0.1:8080` | OOO Core base URL |
| `OOO_PROJECT_ID` | — | Force project id |
| `OOO_ENGINE_PROFILE_ID` | `OOO-ECHO-r1` | Written to vault anchor |
| `OOO_MVP1B` | off (on when Esi configured) | Enable Land (1B) |
| `OOO_NO_AUTO_CONNECT` | off | Set `1` to disable reopen reconnect |

## Vault anchor

On successful Connect for a **saved** document:

```
my-project.rvt
.ooo/my-project.rvt.json
```

Reopening the file **auto-connects** from the anchor (unless `OOO_NO_AUTO_CONNECT=1`).

## Commands

| Command | MVP 1A | Description |
|---------|--------|-------------|
| `OooConnect` | Yes | Bind document → OOO vault + anchor |
| `OooShowHistory` | Yes | Open History window |
| `OooHistory` | Yes | Print history to dialog |
| `OooLand` | 1B | Restore spatial state at a record |
| `OooDisconnect` | Yes | Unbind document |

## Architecture

```
Revit element move / create / delete
    → CaptureService (DocumentChanged + Idling debounce)
    → Ooo.Client submit_record (spatial, tool=revit)
    → OOO Core API
    → History window (GET /history)
```

Land spatial (1B) uses `pull-configuration` → updates element locations via `revit:{UniqueId}`.

See [docs/adapters/revit.md](../../docs/adapters/revit.md) · [MVP 1 Sub-Stages](../../docs/mvp1-sub-stages.md)
