# Esi Desktop (Windows)

**Product:** Esi — design versioning and project memory  
**Stack:** Electron + React (electron-vite)  
**Current version:** see `package.json` (codenames: 0.2.x **Echo**, etc.)

## Canonical documentation

👉 **`../esi/docs/esi-desktop-app-ui-ux-and-backend.md`** — UI/UX map, IPC + `net.fetch`, web API table, flows, troubleshooting.

👉 **`../esi/docs/esi-desktop-ota-releases.md`** — shipping `latest.yml`, installers, `sync:desktop-release`, CI.

Older MVP specs in `esi/docs/esi-mvp-desktop-*.md` are supplementary; the doc above is the **current** reference.

## Quick commands

```bash
npm install
npm run dev          # dev main + renderer
npm run lint         # tsc --noEmit
npm run build        # dist + dist-electron + renderer bundle
npm run dist:win     # NSIS installer + release/latest.yml
npm run verify:release
```

## Repo layout

```
desktop/
  src/main/index.ts      # windows, IPC, net.fetch HTTP proxy, watch, updater
  src/preload/index.ts   # desktopBridge
  src/renderer/          # React UI (App, Sidecar, api, auth)
  release/               # dist:win output (installer, latest.yml, blockmap)
```

## Web integration (short)

Desktop talks to your deployed **esi** API (default **`https://esi.design`** when packaged):

- Auth: `/api/desktop/auth/start`, `/api/desktop/auth/exchange`
- Pairing: `/api/desktop/pairing/claim`
- Data: `/api/me`, `/api/projects`, `/api/projects/[id]/states`, `.../messages`
- Updates: `https://esi.design/api/desktop/updates/windows` (or `ESI_UPDATE_FEED_BASE`)

Full tables and behavior: see the **canonical doc** linked at the top.
