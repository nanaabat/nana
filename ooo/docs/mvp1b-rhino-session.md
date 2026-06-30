# MVP 1B — Land spatial (Rhino session)

Prerequisite: **MVP 1A passed** on the same `.3dm` / project.

## Before Rhino

| Step | Action |
|------|--------|
| A | OOO Core running: `cargo run -p ooo-cli -- serve --port 8080` |
| B | Deploy plugin (if rebuilt): `.\connectors\ooo-for-rhino\scripts\deploy-plugin.ps1` |
| C | Set **`OOO_MVP1B=1`** (user env var), then **restart Rhino** |
| D | On load: command line says **MVP 1B (Land on)** |

### Set OOO_MVP1B on Windows

**PowerShell (current user, persistent):**

```powershell
[System.Environment]::SetEnvironmentVariable("OOO_MVP1B", "1", "User")
```

Then quit Rhino completely and start it again from the Start menu (not an old shortcut).

To turn Land off later: set `OOO_MVP1B` to empty or `0` and restart Rhino.

## 1B pass criteria

| # | Do | Pass |
|---|-----|------|
| 1B.1 | Open saved `.3dm` (auto-connect) or `OooConnect` | connected |
| 1B.2 | `OooShowHistory` | **Land (spatial)** button visible |
| 1B.3 | Move an object away from an early state | model changed |
| 1B.4 | Select an **early** history row (e.g. after genesis or first Move) → **Land** | object jumps back |
| 1B.5 | Position matches that moment (eyeball / measure) | exact enough to trust |
| 1B.6 | Select **latest** head row → Land | back to current state |
| 1B.7 | Undo after Land | Rhino undo works |

**Stance:** *"I can land on an earlier moment and get positions back exactly."*

## Tips

- Land restores **positions** of objects that existed at that record — not new copies from Copy command.
- Land is suppressed from capture (won't spam history with restore moves).
- Status bar shows: `Landed @ rec_... — N object(s) updated`

## After 1B

Next: **[1C — Land material](mvp1c-rhino-session.md)** (color + render material restore on Land).
