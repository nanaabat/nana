# Known publisher Windows downloads & Echo

Goal: users installing **Esi Setup** and **EchoSetup** see **Verified publisher: Aba, Inc** (or your legal entity), not "Unknown publisher", and fewer SmartScreen / Chrome warnings.

---

## What ships today

| Artifact | Host | Signing |
|----------|------|---------|
| **Esi Setup** (desktop `.exe`) | `tryesi.com` / GitHub `desktop-main` | **Unsigned** unless CI secrets set |
| **EchoSetup** (`.cmd` / plugin zip) | `tryesi.com/api/rhino/setup` | Script bundle not Authenticode-signed |
| **Rhino plugin** `.rhp` | GitHub `rhino-beta` release | Typically unsigned |

Web downloads are served over **HTTPS** from `tryesi.com` with safe headers; that does **not** replace code signing.

---

## Step 1 Buy a code-signing certificate

1. Legal entity on cert should match **`Aba, Inc`** (set as `publisherName` only when `WIN_CSC_LINK` / `CSC_LINK` is present; see `new/desktop/electron-builder.config.cjs`).
2. **OV** (~$200-400/yr) minimum for "Verified publisher" in UAC.
3. **EV** (~$400-700/yr) faster SmartScreen reputation; requires hardware token (YubiKey).

Providers: DigiCert, Sectigo, SSL.com (docs in `new/desktop/docs/WINDOWS_CODE_SIGNING_GUIDE.md`).

---

## Step 2 Add GitHub secrets

In repo → **Settings → Secrets → Actions**, for environments **`main-esi-desktop`** and **`test-esi-desktop`**:

| Secret | Value |
|--------|--------|
| `ESI_WIN_SIGN_CERT_BASE64` | Your `.pfx` file, base64-encoded |
| `ESI_WIN_SIGN_CERT_PASSWORD` | PFX password |
| `MAIN_ESI_WEB_BASE_URL` | `https://tryesi.com` |
| `TEST_ESI_WEB_BASE_URL` | `https://esi-test.vercel.app` |

Optional: `ESI_DESKTOP_PUBLISHER_NAME=Aba, Inc`

Encode cert (PowerShell):

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\path\to\aba-codesign.pfx")) | Set-Clipboard
```

---

## Step 3 Rebuild desktop installers

Push to `staging` (triggers `esi-desktop-release-test-and-main.yml`) or run workflow manually.

Verify signed output:

```powershell
Get-AuthenticodeSignature ".\new\desktop\dist\Esi-Windows-x64-Setup-*.exe"
```

Properties → **Digital Signatures** tab should show your CA.

---

## Step 4 Production URLs (Echo + desktop)

| Env | Production | Test |
|-----|------------|------|
| Web | `https://tryesi.com` | `https://esi-test.vercel.app` |
| Supabase auth | `https://auth.tryesi.com` | `https://yxpoedffiylcjpbhzumt.supabase.co` |
| Google OAuth redirect | `https://auth.tryesi.com/auth/v1/callback` | `https://yxpoedffiylcjpbhzumt.supabase.co/auth/v1/callback` |

Smoke:

```bash
node scripts/smoke-echo-hosts.mjs
node scripts/desktop-preflight.mjs
```

---

## Step 5 SmartScreen reputation (after signing)

1. Ship **several signed builds** from the **same** cert and domain.
2. Submit false positives: [Microsoft SmartScreen](https://www.microsoft.com/en-us/wdsi/filesubmission).
3. Use **stable download URLs** (`ESI_DESKTOP_RELEASE_BASE_URL` on Vercel).
4. EV certs often reduce initial warnings.

EchoSetup `.cmd` files are not `.exe` users may still see script warnings; the main trust win is signing **Esi-Windows-*-Setup.exe**.

---

## Related docs

- `new/desktop/docs/WINDOWS_SIGNING_AND_BRANDING.md`
- `new/desktop/docs/WINDOWS_CODE_SIGNING_GUIDE.md`
- `docs/esi-desktop-download-security.md`
- `docs/tryesi-google-auth-branding.md`
