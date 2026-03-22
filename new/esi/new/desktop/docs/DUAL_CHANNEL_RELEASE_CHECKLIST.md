# Dual-channel Windows releases (x64 + ia32) — checklist

## Why “default download” can 404 if only ia32 exists

The website’s **default** download (`/api/desktop/download/windows` with **no** `?arch=`) uses **`readLatestInfoFromPublic()`**, which is intentionally **x64-first**, then **legacy** root `latest.yml`:

1. It looks for the **x64** channel (`x64/latest.yml` or `latest-x64.yml`).
2. If missing, it falls back to a **single** root **`latest.yml`** (old layout).

It does **not** automatically fall back to **ia32**, because:

- Almost every real PC today is **64-bit**; defaulting to ia32 would be wrong for nearly all users.
- Treating ia32 as “last resort default” would hide mistakes (wrong build published, misconfigured bucket).

So: **ia32-only** releases are valid for **niche** installs, but the **primary** site button expects you to also ship **x64** (or legacy `latest.yml`) **or** users use the explicit link **`?arch=ia32`** / the secondary button when ia32 metadata exists.

---

## Security & trust

| Topic | What to watch |
|--------|----------------|
| **HTTPS only** | Host `latest.yml` and `.exe` over **TLS**. electron-updater follows your URLs; HTTP enables tampering in transit. |
| **Signing** | Sign **both** `.exe` files (Authenticode). Two channels = **two** binaries to sign and renew certs for. |
| **Integrity** | Each `latest.yml` has its own **sha512**; publish both and keep them aligned with the files you actually host. |
| **Release bucket / GitHub** | If releases are **private**, protect **`ESI_DESKTOP_RELEASE_AUTH_TOKEN`**; scope tokens minimally; rotate on leak. |
| **Same bucket confusion** | Use **clear paths** (`x64/latest.yml`, `ia32/latest.yml`) so a bad upload doesn’t overwrite the wrong channel. |
| **Version skew** | x64 at **0.8.0** and ia32 still at **0.7.0** is possible if you forget one build — confusing for support; align versions when you can. |
| **Supply chain** | Two artifacts = two things in SBOM/release notes; CI should **fail** if one arch fails to build/sign. |

---

## Operations & esi-test specifically

| Topic | What to watch |
|--------|----------------|
| **Test vs prod** | Keep **esi-test** on **test** Supabase, URLs, and secrets (see `docs/esi-environments-test-vs-main.md`). Don’t point test at prod desktop buckets by mistake. |
| **Staging downloads** | Test URLs are often **noindex** / internal — still treat binaries as sensitive (they’re installable code). |
| **Double CI work** | `build:win:x64` + `build:win:ia32` = **two** builds, **two** uploads, **two** YAML files per release. Automate or document so one isn’t forgotten. |
| **Storage & cost** | Roughly **2×** installer size per release (minus shared blockmaps if any). |
| **Support** | Users may not know “x64 vs ia32”; keep the **in-app / web copy** (you already added) and consider a short internal runbook. |
| **Auto-update behavior** | Each installed app only follows **its** arch feed — verify on a real **32-bit VM** once before relying on ia32 OTA. |

---

## Things the code does *not* solve for you

- **Legal / ToS** in the NSIS license text (placeholder in `prep-license.cjs` — replace before wide distribution).
- **SmartScreen / reputation** — still applies per binary and per signing identity.
- **Accidental publishing** of unsigned or wrong-arch files — prevented by process and CI, not by the web app alone.

---

## Quick “before we turn on both on esi-test”

- [ ] Run **`npm run release:win:prepare`** (or CI `release:win:prepare`) so **x64 and ia32** share the **same** `package.json` version and `verify:win:release-pair` passes.
- [ ] Both channels’ `latest.yml` files uploaded and **open correctly** in browser (YAML, correct `path` / `files`).
- [ ] Both `.exe` install on the intended arch and **auto-update** hits the right feed (`…/windows/x64/` vs `…/windows/ia32/`).
- [ ] Vercel / server env: **`ESI_DESKTOP_RELEASE_BASE_URL`** (if used) points to **test** assets, not production.
- [ ] Optional: **`ESI_DESKTOP_WINDOWS_IA32_DOWNLOAD_URL`** only if ia32 is hosted **outside** the same bucket; otherwise rely on `ia32/latest.yml` + `?arch=ia32`.

## NPM scripts (dual release)

| Script | Purpose |
|--------|---------|
| `release:win:prepare` | Full pipeline: `build:win:all` + dual `latest.yml` + verify (use in CI). |
| `release:win:dual` | Same as `release:win:prepare` or **staged** manual gates via `ESI_MANUAL_TEST_GATES=1`. |
| `build:win:all` | x64 → ia32 → collate into `dist/` (no YAML yet). |
| `finalize:win:dual` | Generate YAML + `verify:win:release-pair` (needs both exes already in `dist/`). |

See also: `WINDOWS_ARCHITECTURE.md`, `WINDOWS_SIGNING_AND_BRANDING.md`, `docs/esi-desktop-download-security.md`.
