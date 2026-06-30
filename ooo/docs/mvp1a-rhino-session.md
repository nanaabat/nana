# MVP 1A — Rhino live test session (printable)

Run preflight first: `.\scripts\mvp1a-preflight.ps1 -BuildRhino`

## Before Rhino

| Step | Action | Pass |
|------|--------|------|
| A | `cargo run -p ooo-cli -- serve --port 8080` | `/health` ok |
| B | Preflight green (or API smoke pass) | scripts ok |
| C | Install `Ooo.Rhino.rhp` via `_PlugInManager` | plugin loads |
| D | Plugin says **MVP 1A (Land off)** | command line |

## In Rhino (checklist 1A.1–1A.6)

| # | Do | Pass |
|---|-----|------|
| 1A.1 | Save `.3dm` → `OooConnect` | project_id + `.ooo/config.json` written |
| 1A.2 | `OooShowHistory` | panel opens |
| 1A.3 | 10× Move / Rotate / Scale on objects | 10+ new rows (plus genesis) |
| 1A.4 | Read Time, Label, Actor columns | readable, Rhino responsive |
| 1A.5 | No Land button (default mode) | view only |
| 1A.6 | Click **Refresh** | same count as before |

## Verify API (optional)

Replace `PROJECT_ID` from connect output:

```powershell
Invoke-RestMethod "http://127.0.0.1:8080/v1/projects/PROJECT_ID/history"
```

## Reopen test (anchor)

1. Close Rhino
2. Reopen same `.3dm`
3. Plugin should auto-connect (quiet) if anchor exists
4. `OooShowHistory` → history still there

## After 1A passes

Set `OOO_MVP1B=1` and restart Rhino to begin **1B Land** testing.
