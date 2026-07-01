# OOO for Rhino — Esi paid beta connect

When `ESI_APP_URL` is set, **OooConnect** checks Esi before talking to Core.

## Env vars (Rhino / system)

| Variable | Purpose |
|----------|---------|
| `ESI_APP_URL` | Esi web app, e.g. `http://localhost:3000` |
| `ESI_ACCESS_TOKEN` | Supabase JWT from Esi sign-in (Bearer) |
| `OOO_API` | Fallback Core URL when Esi not configured |

Token file (optional): `%USERPROFILE%\.esi\access_token`

## Flow

1. Subscribe at `{ESI_APP_URL}/beta` with invite code
2. Sign in to Esi (desktop or web) — copy access token
3. Set `ESI_ACCESS_TOKEN` (or save to token file)
4. `OooConnect` → `GET /api/ooo/session` → must be `ready: true`
5. Core endpoint comes from session `ooo_endpoint`

Without `ESI_APP_URL`, behavior is unchanged (local Core only).

## Analytics (when Esi configured)

Events sent to `POST /api/analytics/events`:

- `connect.succeeded` / `connect.failed`
- `record.submitted` (+ command name)
- `land.completed`
- `history.panel.opened`
- `land.wrong_reported` via **OooReportWrongLand**

No geometry or mesh bytes are included.

## Deploy

Rebuild and deploy the plugin after pulling connector changes:

```powershell
# From ooo repo — Rhino must be fully quit
.\connectors\ooo-for-rhino\scripts\deploy-plugin.ps1
```
