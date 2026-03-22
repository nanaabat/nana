# Windows code signing — how it works, cost, and what to do

## Can you avoid paying?

**For downloads that most people trust (Chrome + Windows): basically no.**

| Approach | Cost | What users see |
|----------|------|----------------|
| **No signing** | $0 | “Unknown publisher”, SmartScreen, Chrome warnings — what you have now |
| **Self-signed cert** | $0 | Still **not** trusted by Windows for “Verified publisher”; users may see **worse** prompts unless they manually install your root CA (not realistic for public apps) |
| **CA-issued code-signing cert (OV/EV)** | **Paid** (usually yearly) | **Verified publisher**, best path for SmartScreen reputation over time |

Microsoft and Google only treat **public CAs** in their trust programs as “real” for normal software distribution. That is a **business product**, not a free community perk.

**Possible discounts (not “free”):** Some CAs offer **lower pricing for open-source projects** or startups — you still pay something and complete identity verification.

**Bottom line:** If you ship a `.exe` to strangers, plan on **buying a code-signing certificate** when you’re serious about UX. Until then, document “Chrome may block → Keep” for testers.

---

## What you’re buying (OV vs EV)

You buy a **code signing certificate** from a **public CA** (examples: DigiCert, Sectigo, SSL.com — shop around; prices change).

| Type | Typical use | Notes |
|------|-------------|--------|
| **OV** (Organization Validation) | Most indie / small teams | Cheaper than EV; identity verified for your **organization** |
| **EV** (Extended Validation) | When SmartScreen “warm-up” feels too slow | Often **faster** initial trust with **Microsoft SmartScreen**; requires stricter vetting and historically used a physical token (YubiKey/HSM) — check current CA rules |

Both sign **Authenticode** (what Windows expects for `.exe`). **EV is not magic for Chrome** — Google uses its own signals — but **signing + same publisher over time** is still the standard.

---

## What you receive from the CA

Usually:

1. A **`.pfx`** (PKCS#12) file **or** instructions to create one from a token.
2. A **password** for the PFX.
3. Sometimes a **cross-signing** or intermediate chain file — your CA’s docs tell you if you need extra steps.

**Security:** Treat the PFX like a **password to your company**. Never commit it to git. Use **GitHub Actions secrets** (or Azure Key Vault, etc.) in CI.

---

## How signing fits into your build (electron-builder)

This repo’s Windows build is **`electron-builder`** (`electron-builder.config.cjs`). When the right environment variables are set, it will **sign the installer and app** as part of `npm run build:win` / `release:win:prepare`.

### Environment variables (standard pattern)

| Variable | Meaning |
|----------|---------|
| `CSC_LINK` | Path to `.pfx` on disk, **or** a `https://` URL to the PFX, **or** the **base64** of the Pfx file (common in CI) |
| `CSC_KEY_PASSWORD` | Password for the PFX |

Optional (already defaulted in config for timestamping):

| Variable | Meaning |
|----------|---------|
| `ESI_WIN_SIGN_TIMESTAMP_URL` | RFC3161 timestamp server (default: DigiCert) |

`publisherName` / **“Verified publisher”** must match what’s **on the certificate** (see `WINDOWS_SIGNING_AND_BRANDING.md`).

---

## Local signing (your PC)

1. **Install the certificate** (double-click PFX or import via certmgr) **or** keep the PFX file path only for signing (electron-builder can use the file directly).

2. In PowerShell **from `new/desktop`**:

```powershell
$env:CSC_LINK = "C:\path\to\your-certificate.pfx"
$env:CSC_KEY_PASSWORD = "your-pfx-password"
npm run build:win
```

3. Check the output `.exe`:  
   - Right-click → **Properties** → **Digital Signatures** tab should list your signature.

If `CSC_LINK` / password are wrong, the build may still produce an **unsigned** installer — always verify the **Digital Signatures** tab.

---

## CI signing (GitHub Actions) — pattern

1. **Encode the PFX as base64** (one-time, on a trusted machine):

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\path\cert.pfx")) | Set-Clipboard
   ```

2. In the repo: **Settings → Secrets and variables → Actions**, add:

   - `CSC_LINK` = the base64 string (electron-builder accepts base64 for `CSC_LINK` in many setups — confirm with [electron-builder code signing docs](https://www.electron.build/code-signing) for your version), **or** use a **secure URL** to the PFX stored in a private location.
   - `CSC_KEY_PASSWORD` = PFX password.

   *Exact secret names can match what your workflow expects — align with `.github/workflows/esi-desktop-release-test-and-main.yml`.*

3. In the workflow YAML, **export** these as env vars for the step that runs `npm run release:win:prepare`.

4. **Never** print secrets in logs.

---

## After you sign

1. **Same cert for many releases** — reputation attaches to the **signing identity**, not each file forever in isolation.
2. **New version = new file hash** — some warnings can still appear briefly; that’s normal.
3. **Timestamp** every signature (your config already points at a timestamp server) so the signature stays valid after the cert expires.

---

## Further reading

- **Branding + publisher name:** [WINDOWS_SIGNING_AND_BRANDING.md](./WINDOWS_SIGNING_AND_BRANDING.md)  
- **Chrome / Safe Browsing context:** `docs/esi-desktop-download-security.md` (Next app folder)  
- **Upstream:** [electron-builder — Code Signing](https://www.electron.build/code-signing)
