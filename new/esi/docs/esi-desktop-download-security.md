# Esi Desktop — download safety & browser warnings

## What users see

- **Chrome** may show “Improve download protection” or block rare file types. That flow is controlled by **Google Safe Browsing** and device policy, not by the Esi web app alone.
- **Windows SmartScreen** may prompt when running a new or unsigned `.exe`.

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
