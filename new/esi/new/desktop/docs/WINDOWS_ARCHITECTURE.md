# Windows installers: x64 vs ia32 (32-bit)

## Plain English (how updates work now)

- The desktop app uses **`process.arch`** and checks **one update URL per CPU**:  
  `…/api/desktop/updates/windows/x64/latest.yml`, `…/ia32/latest.yml`, or `…/arm64/latest.yml`.
- Each YAML file points at **that architecture’s** `.exe`. So **x64** and **ia32** can both receive **automatic updates** — each installed build follows **its own** feed.
- You publish **two** `latest.yml` files (one per arch), e.g. **`x64/latest.yml`** and **`ia32/latest.yml`** (or **`latest-x64.yml`** / **`latest-ia32.yml`** at the bucket root — the Next.js server accepts both layouts).

**Legacy:** a single root **`latest.yml`** still works for older app versions that used `…/updates/windows/latest.yml` without an arch folder.

**Download page:** if **`ia32/latest.yml`** exists on the same site, `/api/desktop/info` exposes **`?arch=ia32`** automatically — no env var required.  
**`ESI_DESKTOP_WINDOWS_IA32_DOWNLOAD_URL`** remains an optional override to point the ia32 button at an **external** URL.

**Test site (`esi-test` / test-esi-web):** builds that use `node scripts/build-web.mjs --env test` set **`NEXT_PUBLIC_ESI_SITE_TIER=test`**, so the download UI shows an extra **amber banner** explaining x64 vs ia32 for testers.

## Quick reference

| Your Windows “System type” (Settings → System → About) | Use this build |
|--------------------------------------------------------|----------------|
| **64-bit operating system, x64-based processor**       | **x64** — `Esi-Windows-x64-Setup-*.exe` |
| **32-bit operating system, x86-based processor**        | **ia32** — `Esi-Windows-ia32-Setup-*.exe` |
| **64-bit operating system, ARM-based processor**       | **ARM64** if you ship it — `Esi-Windows-arm64-Setup-*.exe` |

**electron-builder** uses the label **`ia32`** for the classic **32-bit x86** Windows target (same idea as “x86” or “Win32”).

## What we ship by default

- **`npm run build:win`** / **`build:win:x64`** → one **x64** installer. This matches **almost all** users.
- **`npm run build:win:ia32`** → a separate **ia32** installer only for PCs still on **32-bit Windows** (uncommon).

Each build embeds a **license / notice** (`scripts/prep-license.cjs`) that says which CPU architecture that `.exe` is for, so the wizard matches the Cursor-style “read before you continue” flow.

## Publishing checklist (both channels)

After `npm run build:win:x64` / `npm run build:win:ia32`, upload each **`dist/latest.yml`** to your release store as:

| Build | Preferred path | Alternate flat name |
|-------|----------------|---------------------|
| x64 | `x64/latest.yml` | `latest-x64.yml` |
| ia32 | `ia32/latest.yml` | `latest-ia32.yml` |

Keep the referenced `.exe` / `.blockmap` beside them (same as today).

## Auto-updater

Each installed app (x64 vs ia32) uses **`…/updates/windows/<arch>/latest.yml`**, so OTA stays on the correct CPU line.

### Default download 404 when only ia32 exists

The main download button (no `?arch=`) is **x64-first**, then **legacy** `latest.yml`. It does **not** default to ia32 — almost all users need x64; auto-defaulting to ia32 would be unsafe/wrong. If you ship **only** ia32, use **`?arch=ia32`** or publish **x64** (or legacy `latest.yml`) for the default button.

**Security / ops before enabling both on esi-test:** see **[DUAL_CHANNEL_RELEASE_CHECKLIST.md](./DUAL_CHANNEL_RELEASE_CHECKLIST.md)**.
