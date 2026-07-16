# gos-cli

GOS (Geometry Object Store) client for **any CAD sheet**.

Public product: create an Esi account, pay monthly for GOS Core, Seal files. **No beta invite code.**

## Setup

```bash
export ESI_WEB_ORIGIN=https://your-esi-host
export ESI_ACCESS_TOKEN=<bearer jwt>

node packages/gos-cli/bin/gos.js init --vault <vault_uuid> --web-origin "$ESI_WEB_ORIGIN"
node packages/gos-cli/bin/gos.js seal ./model.3dm --label "Massing v1"
node packages/gos-cli/bin/gos.js pull --sheet-key model.3dm --out ./restored.3dm
```

Checkout (browser, signed in): `POST /api/gos/checkout` (no invite).
