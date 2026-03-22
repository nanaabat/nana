# Esi Desktop — download safety & browser warnings

## What users see

- **Chrome** may show **“Suspicious download blocked”** (or “This file is dangerous”) for `.exe` files. That is **Google Safe Browsing** + download reputation — not something the Esi site can fully disable. **New versions** (e.g. `0.7.1` with a new file hash) are often flagged more than an older build (`0.7.0`) that already gained some reputation.
- **Windows SmartScreen** may prompt when running a new or unsigned `.exe`.

### What does *not* fix it by itself

- Changing the filename, hosting on GitHub vs your site, or “looking more legit” in the UI — those help a little, but **the main fix is Authenticode signing** and **time/reputation** on the same signing identity.

### If you must reduce Chrome blocks (practical order)

1. **Sign every release** with a **commercial code-signing certificate** (OV or **EV**). EV often establishes **Microsoft SmartScreen** trust faster; Chrome still uses its own signals but signed, known publishers fare better over time.
2. **Keep the same publisher / cert** across releases so reputation accumulates instead of resetting with a new identity.
3. **Timestamp** signatures (already supported via `ESI_WIN_SIGN_TIMESTAMP_URL` / DigiCert default in `electron-builder.config.cjs`).
4. For false positives after you sign: use **Microsoft’s** submission flow for SmartScreen; for **Google**, use [Safe Browsing incorrect warnings](https://safebrowsing.google.com/safebrowsing/report_general/) only when appropriate — signing + reputation is the normal path.

See **`new/desktop/docs/WINDOWS_SIGNING_AND_BRANDING.md`** for `CSC_LINK` / `CSC_KEY_PASSWORD` in CI.

## What actually reduces warnings

1. **Code signing (Authenticode)**  
   Sign the installer and updater with a trusted certificate (OV/EV). This is the main lever for Windows and for long-term **download reputation** on your domain.

2. **HTTPS & stable origin**  
   Serve downloads from a consistent, TLS-protected hostname. Avoid rotating URLs or suspicious redirects.

3. **Reputation over time**  
   New binaries and new signing identities are more likely to be flagged until reputation builds.

4. **Transparency**  
   Publish `sha512` in `latest.yml` (electron-builder does this) so the site can show checksums for manual verification.

## Web app behavior

- Download route uses **`application/octet-stream`** for `.exe`, **`Content-Disposition: attachment`**, and headers such as **`X-Content-Type-Options: nosniff`** and **`Referrer-Policy: no-referrer`**.
- The in-app **download guide** explains Chrome/Windows prompts; it does **not** replace Safe Browsing.

## Build pipeline (electron-builder)

When you have a certificate, configure signing in CI (environment variables such as `CSC_LINK` / `CSC_KEY_PASSWORD` or your team’s equivalents) and keep the signing key out of the repo.

**Windows installer filename** is generated as `Esi-Windows-${arch}-Setup-${version}.exe` (e.g. `Esi-Windows-x64-Setup-0.7.0.exe`). Publish **per-arch** `latest.yml` files (e.g. `x64/latest.yml` and `ia32/latest.yml`) so auto-update and downloads stay on the right CPU — see `new/desktop/docs/WINDOWS_ARCHITECTURE.md`.

**Branded icon + UAC “Verified publisher”** (Aba, Inc): see `new/desktop/docs/WINDOWS_SIGNING_AND_BRANDING.md` in this repo.

**Optional external ia32 URL:** set **`ESI_DESKTOP_WINDOWS_IA32_DOWNLOAD_URL`** only if the 32-bit installer is hosted elsewhere; if `ia32/latest.yml` is on the same site, the API exposes `?arch=ia32` automatically.

See also: `docs/esi-desktop-shipping-checklist.md` and `docs/esi-desktop-release-gates.md`.

**Before every push / release:** **`docs/esi-push-security-checklist.md`** (secrets, HTTPS, signing, test vs prod).
