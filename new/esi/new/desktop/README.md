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

## Build smoke (CI-safe)

Validates electron-builder config load + GOS wiring (`gos-client.js`, preload `writeBinaryFileInFolder`, etc.) without packaging:

```powershell
npm run test:smoke
```

From the web package (`new/esi`):

```powershell
npm run test:desktop
```

## Optional Commit HUD

Tray → **Show commit HUD** opens the Next-style commit panel (not the old **E**). **×** closes it.

## Windows release build (installer)

Heavy (downloads Electron tooling, produces NSIS). Not the default CI smoke.

```powershell
npm install
npm run build:win
# or prepare release artifacts + latest.yml:
npm run release:win:prepare
```

### One `.exe` cannot be both x64 and ia32

Electron / Windows need **two separate NSIS builds** (different PE architectures). There is no single installer that “detects and picks” CPU at install time in this stack **always ship two files** for dual support, with the **same semver** in `package.json` (bump once per release).

### Default: ship what you build (usually x64 only)

- **`npm run release:win:prepare`** **`build:win`** (x64 NSIS to `dist/`) → **`finalize:win`** (writes `latest.yml`, **`x64/latest.yml`**, **`latest-x64.yml`** same payload + **verify**). This matches **esi-test** / GitHub Actions without requiring ia32.
- **`npm run build:win`** x64 only (local quick build).
- **Both x64 + ia32** (same semver, two installers): **`npm run release:win:prepare:dual`** (or **`release:win:dual`**) see `scripts/release-windows-dual.cjs` and `docs/DUAL_CHANNEL_RELEASE_CHECKLIST.md`.
- **Staged manual testing** (dual): `ESI_MANUAL_TEST_GATES=1 npm run release:win:dual` see script header.

- **License page** in the NSIS wizard states which architecture each build targets (`scripts/prep-license.cjs` runs before each arch build).
- **Icon:** prefer `build/icon-source.png` (3D dial), fallback `build/icon.svg`; then `npm run icons:win` (runs automatically before builds).
- **“Verified publisher: Aba, Inc”** in UAC requires **Authenticode signing** see **[docs/WINDOWS_SIGNING_AND_BRANDING.md](./docs/WINDOWS_SIGNING_AND_BRANDING.md)** and **[docs/WINDOWS_ARCHITECTURE.md](./docs/WINDOWS_ARCHITECTURE.md)** (x64 vs ia32).

## Version

See `package.json`. Console logs the version on startup.

## OOO versioning (preview)

The commit composer includes an **OOO** dropdown with bundle tiers (**Moment**, **Echo**, **Trace**, **Snapshot**, **Arc**).
See **[docs/OOO.md](./docs/OOO.md)** for the working codename definition (desktop behavior today).
For the beta, see:
- **[OOO Versioning Strategy](../../docs/ooo-versioning-strategy.md)**
- **[OOO Technical Architecture](../../docs/ooo-technical-architecture.md)**
- **[OOO Beta Team Playbook](../../docs/ooo-beta-team-playbook.md)**

## Commands (2D/3D + UI)

All Explorer quick commands and slash commands are registered in **`src/renderer/commands-registry.js`**. Which actions are **live / stub / blocked** (and why) is documented in **[docs/COMMANDS.md](./docs/COMMANDS.md)**.

For the UI capability matrix (Title Bar, Task/Tool Bar, Status Bar, Commit Panel, Toggle Panels) mapped to backend readiness for 2D/3D versioning, see **[docs/FEATURE_CHARACTERISTICS_2D_3D.md](./docs/FEATURE_CHARACTERISTICS_2D_3D.md)**.

For a concise mapping of desktop features to the larger product workflow (identity, project context, commit/versioning, release reliability), see **[docs/DESKTOP_FEATURES_REFERENCE.md](./docs/DESKTOP_FEATURES_REFERENCE.md)**.
