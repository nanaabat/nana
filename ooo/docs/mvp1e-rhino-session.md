# MVP 1E — Persist (Rhino session)

Prerequisites: **1A**, **1B**, **1C**, and **1D** passed on the same `.3dm` / project (or `OooSelfTest` ALL PASS + spot-check 1B–1D).

## What 1E proves

> *"My history survives closing Rhino."*

| In scope | Out of scope |
|----------|--------------|
| Full timeline after reopen | Esi cloud sync (Gate 4) |
| Auto-connect from vault anchor | Two Rhino instances same project |
| Land still exact after restart | 50-user hosted scale |

**Knowledge ladder:** L2 States (history persists across sessions).

---

## Before Rhino

| Step | Action |
|------|--------|
| A | OOO Core running — **leave it running through the quit/reopen test** |
| B | Latest plugin deployed |
| C | `OOO_MVP1B=1` (user env), Rhino restarted |
| D | `OooSelfTest` → ALL PASS |
| E | Confirm **`OOO_NO_AUTO_CONNECT` is not set** to `1` |

**Terminal A (keep open entire test):**

```powershell
cd C:\Users\nanaa\OneDrive\Desktop\nana\ooo
cargo run -p ooo-cli -- serve --port 8080
```

---

## Setup (session 1 — build history)

Use a **saved** `.3dm` path (not Untitled). Example: `C:\Projects\studio-test.3dm`.

| # | Do | Pass |
|---|-----|------|
| 1E.0 | Save the file to disk | `doc.Path` is set |
| 1E.1 | `OooConnect` | Command line: connected + `project_id` |
| 1E.2 | Confirm anchor beside file | `.ooo\<filename>.json` or legacy `.ooo\config.json` exists next to `.3dm` |
| 1E.3 | `OooShowHistory` | Panel open |
| 1E.4 | Model **≥ 5 minutes** of real edits | Mix of: **Move**, **recolor**, **Trim** or **Boolean** (1D) |
| 1E.5 | Note **history row count** (Refresh) | e.g. 12 rows — write it down |
| 1E.6 | Pick a **middle** row (not genesis, not latest) | e.g. after 2nd move, before trim |
| 1E.7 | **Save** the `.3dm` (Ctrl+S) | Command line: `OOO: save synced to history record rec_…` |
| 1E.8 | Note viewport: object **positions**, **colors**, **shapes** at latest head | baseline for comparison |

---

## The persist test (session 2 — quit and return)

| # | Do | Pass |
|---|-----|------|
| 1E.9 | **Quit Rhino completely** | No `Rhino.exe` in Task Manager |
| 1E.10 | Core still running | `http://127.0.0.1:8080/health` → ok |
| 1E.11 | Reopen **same** `.3dm` | File opens |
| 1E.12 | Auto-connect | Command line: `OOO: reconnected on open — proj_…` (no manual `OooConnect`) |
| 1E.13 | `OooShowHistory` → **Refresh** | **Same row count** as 1E.5 (±0 if you saved only) |
| 1E.14 | Select the **middle row** from 1E.6 → **Land** | Spatial + color + shape match that moment |
| 1E.15 | Select **latest** row → **Land** | Matches 1E.8 baseline |
| 1E.16 | (Optional) Land on **pre-trim** row after trim was captured | Untrimmed shape exact (1D still holds) |

**Stance:** *"I closed Rhino, came back, and the time machine still works exactly."*

---

## Fail criteria (stop and fix)

| Symptom | Likely cause |
|---------|----------------|
| No auto-connect on open | Unsaved file; no anchor; `OOO_NO_AUTO_CONNECT=1` |
| Empty history after reopen | Wrong Core / data dir; different `project_id` |
| Land wrong pose/color/shape | Pool or GUID issue — treat as 1B/1C/1D regression |
| `404` on history | Core not running or stale Core |
| Row count much lower | Connected to new project — check anchor `vault_id` |

---

## Quick checklist (copy for sign-off)

```
[ ] Core stayed up through quit/reopen
[ ] Saved .3dm with .ooo anchor
[ ] Auto-connect on reopen (no OooConnect)
[ ] History row count matches
[ ] Land middle row — exact
[ ] Land latest — exact
[ ] 1D shape (trim/reshape) still exact if tested
```

**1E PASS:** all boxes checked.

---

## After 1E

Next: **[1F — Trust](mvp1-sub-stages.md)** — one week, 5+ testers, zero wrong landings.

See [Pilot Readiness Tests](pilot-readiness-tests.md) Gate 1.
