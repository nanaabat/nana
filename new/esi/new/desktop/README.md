# Esi Desktop (Electron)

## If you still see the round **“E”** on the desktop

That window comes from an **older build** of this app. **Current source does not create it.**

1. **Tray:** right-click **Esi** → **Quit** (if present).
2. **Kill stale processes** (PowerShell, from this folder):

   ```powershell
   npm run stop-old
   ```
   (or `.\scripts\stop-old-esi.ps1`)

3. **Task Manager → Details:** end **Esi.exe** or **electron.exe** that belongs to this project (check *Open file location*).
4. **Uninstall** an old **Esi Setup** from Windows *Apps* if you installed a previous version, then use `npm run dev` or install a new build.

## Run (dev)

```powershell
cd path\to\new\desktop
npm install
npm run dev
```

## Optional Commit HUD

Tray → **Show commit HUD** opens the Next-style commit panel (not the old **E**). **×** closes it.

## Version

See `package.json`. Console logs the version on startup.

## OOO versioning (preview)

The commit composer includes an **OOO** dropdown with codenames (**Moment**, **Echo**, **Trace**, **Snapshot**, **Chronicle**). See **[docs/OOO.md](./docs/OOO.md)** for the working definition and future versioning models.

## Commands (2D/3D + UI)

All Explorer quick commands and slash commands are registered in **`src/renderer/commands-registry.js`**. Which actions are **live / stub / blocked** (and why) is documented in **[docs/COMMANDS.md](./docs/COMMANDS.md)**.
