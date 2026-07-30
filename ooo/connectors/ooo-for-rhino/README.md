# OOO for Rhino — MVP 1A / 1B

Rhino connector: **spatial capture**, **history panel**, vault anchor, and **Land spatial** (MVP 1B).

## Quick start (MVP 1A live test)

**Terminal A — OOO Core**

```powershell
cd C:\Users\nanaa\OneDrive\Desktop\nana\ooo
cargo run -p ooo-cli -- serve --port 8080
```

**Terminal B — Preflight + build**

```powershell
cd C:\Users\nanaa\OneDrive\Desktop\nana\ooo
.\scripts\mvp1a-preflight.ps1 -BuildRhino
```

**Rhino**

1. `_PlugInManager` → Install → `Ooo.Rhino.rhp` (path printed by preflight)
2. Open or create a `.3dm` — **save the file** so vault anchor can be written
3. `OooConnect` — binds vault, writes `.ooo/config.json` beside the file
4. `OooShowHistory` (alias `History` / `ShowHistory`, hotkey `Ctrl+Alt+H`) — open History panel
5. Move / Rotate / Scale objects — history grows
6. **Refresh** — count matches API

History travel: **Seals | Moments** tabs · **hover / ↑↓** preview via warm cache (A) or transform scrub (B) — never cold-rebuilds while scrubbing · **Enter / click** travels · background Idle warm is cancellable if you jump tips · **HistoryGo** (`Ctrl+Alt+G`) focuses the Switcher (`S`/`M` tabs) · **→** opens a Seal span. Warm cache is stripped on Save (`.3dm` stays light).

See [docs/mvp1a-live-test-prep.md](../../docs/mvp1a-live-test-prep.md) for the full 1A gate.

<!-- beta release: CI workflow ooo-rhino-plugin-release.yml -->

## MVP modes

| Mode | Land | How |
|------|------|-----|
| **1A** (default) | Off | History view only — pass 1A gate |
| **1B** | On | Set `OOO_MVP1B=1` before launching Rhino |

## Prerequisites

1. **OOO Core** on `http://127.0.0.1:8080`
2. **Rhino 8** (RhinoCommon 8.x in csproj; Rhino 7 needs package retarget)
3. **.NET SDK** — https://dotnet.microsoft.com/download

## Build

```powershell
.\scripts\build.ps1
.\scripts\install-hint.ps1   # prints .rhp path
```

## Vault anchor (ADR-012)

On successful `OooConnect` for a **saved** document:

```
my-studio.3dm
.ooo/config.json   ← vault_id, ooo_endpoint, engine_profile_id
```

Reopening the file **auto-connects** from the anchor (unless `OOO_NO_AUTO_CONNECT=1`).

Example: [examples/vault-anchor-config.json](../../examples/vault-anchor-config.json)

## Environment

| Variable | Default | Purpose |
|----------|---------|---------|
| `OOO_API` | `http://127.0.0.1:8080` | OOO Core base URL |
| `OOO_PROJECT_ID` | — | Force project id (skip create prompt) |
| `OOO_ENGINE_PROFILE_ID` | `OOO-ECHO-r1` | Written to vault anchor |
| `OOO_MVP1B` | off | Set `1` to enable Land (1B) |
| `OOO_NO_AUTO_CONNECT` | off | Set `1` to disable open-file reconnect |
| `ESI_PROJECT_URL` | — | Optional Esi vault link in anchor |

## Commands

| Command | MVP 1A | Description |
|---------|--------|-------------|
| `OooConnect` | Yes | Bind document → OOO vault + anchor (`Connect` / `Ctrl+Alt+C`) |
| `OooVaults` | Yes | List Esi-linked vaults and open one in this document |
| `OooRecover` | Yes | Recover crash / unsaved sessions from this PC's journal |
| `OooShowHistory` | Yes | Open History panel (`History` / `ShowHistory` / `Ctrl+Alt+H`) |
| `OooHistoryGo` | Yes | Focus History Switcher (`HistoryGo` / `Ctrl+Alt+G`; then `S`/`M` · ↑↓ · Enter) |
| `OooHistory` | Yes | Print history to command line |
| `OooLand` | 1B only | Restore spatial transforms |
| `OooSeal` | — | Name the tip (`Seal` / `Ctrl+Alt+S`) |

## Architecture

```
Rhino Move/Rotate/Scale
    → CaptureService (EndCommand hook)
    → Ooo.Client submit_record (spatial)
    → OOO Core API
    → History panel (GET /history)
```

Land spatial (1B) uses `pull-configuration` → updates transforms via `rhino:{guid}`.

See [docs/adapters/rhino.md](../../docs/adapters/rhino.md) · [MVP 1 Sub-Stages](../../docs/mvp1-sub-stages.md)

## Beta release (esi-test)

CI workflow **OOO for Rhino plugin release (beta)** publishes `rhino7.zip` and `rhino8.zip` to GitHub release tag [`rhino-beta`](https://github.com/nanaabat/nana/releases/tag/rhino-beta). esi-test serves them via `/api/rhino/download` when `ESI_RHINO_PLUGIN_RELEASE_BASE_URL` points at that release.
