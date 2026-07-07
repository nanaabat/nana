# Security checklist before you push / ship

Use this **right before** merging to `staging`/`main`, cutting a desktop release, or changing **esi-test** / **esi-main** production config.

---

## 1. Secrets & configuration

| Check | Why |
|--------|-----|
| **No secrets in git** | Confirm `.env.local`, `.pfx`, tokens, and `ESI_DESKTOP_RELEASE_AUTH_TOKEN` are **not** committed. Use Vercel/GitHub **encrypted** env only. |
| **PAT scope (GitHub private releases)** | `ESI_DESKTOP_RELEASE_AUTH_TOKEN` should be **minimal** (e.g. classic `repo` for private release assets). Rotate if leaked or an employee leaves. |
| **Server-only vars** | `ESI_DESKTOP_*` download URLs and tokens are **server** env vars — never prefix with `NEXT_PUBLIC_` unless you intend to expose them in the browser bundle. |
| **Supabase** | Production uses **live** keys only on **esi-main**; test project on **esi-test**. Auth redirect URLs include both hosts where users sign in. |
| **Supabase migrations** | If the branch adds/changes `new/esi/supabase/migrations/*.sql`, apply them on the matching DB **before** shipping. Check with: `npm run migrations:pending --prefix new/esi` (from repo root). See [`supabase-migrations-before-release.md`](supabase-migrations-before-release.md). |

---

## 2. Desktop binaries & updates

| Check | Why |
|--------|-----|
| **HTTPS only** | `ESI_DESKTOP_RELEASE_BASE_URL` must be **`https://`**. HTTP allows tampering with `latest.yml` or installers in transit. |
| **Code signing** | Prefer **Authenticode** on the `.exe` in CI (`WIN_CSC_*` / your cert secrets). Unsigned builds are easier for AV/SmartScreen to flag. |
| **One release = one trusted source** | Don’t mix **test** and **prod** artifacts in the same tag/bucket path. |
| **Integrity** | `latest.yml` sha512 must match the hosted `.exe` / blockmap (generator + verify scripts enforce this in CI). |
| **Installer license text** | Replace placeholder legal text in `new/desktop/scripts/prep-license.cjs` before **public** wide distribution. |

---

## 3. Web app & downloads

| Check | Why |
|--------|-----|
| **Download API** | Routes are same-origin or trusted CDN; no open redirects on download URLs. |
| **Headers** | Download route already sets `nosniff`, `no-referrer`, etc. — keep them when changing that code. |
| **Dependency updates** | Periodically `npm audit` / Dependabot; critical vulns in Next or Electron should be patched before big launches. |

---

## 4. CI / GitHub Actions

| Check | Why |
|--------|-----|
| **Workflow permissions** | `contents: write` is needed for releases — don’t grant more than required on that workflow. |
| **Fork PRs** | Be careful running **untrusted** PR workflows with secrets; use approval gates for first-time contributors if needed. |
| **Signing cert in CI** | PFX in `RUNNER_TEMP` is OK for the job; ensure secrets aren’t logged in build scripts. |

---

## 5. Environments (esi-test vs esi-main)

| Check | Why |
|--------|-----|
| **Separate Supabase projects** | Avoid test data or test keys on production. |
| **Robots / indexing** | Keep **test** sites **noindex** where possible so internal builds aren’t indexed as “official.” |
| **Release tags** | `desktop-test` vs `desktop-main` (or your naming) — don’t point production web at **test** GitHub tags. |

---

## 6. What we don’t fix in code

- **Browser Safe Browsing** / Chrome warnings — reduced by signing + reputation, not by app code alone.  
- **User social engineering** — educate users to download only from your official domain.  
- **Lost device / stolen PAT** — rotate tokens and review GitHub org audit log if suspected.

---

## Quick “go / no-go” before push

- [ ] Env vars reviewed (no secrets in repo; production vs test correct).  
- [ ] Desktop release URL is **HTTPS** and matches the environment you intend (test vs main).  
- [ ] Signing configured for production desktop builds (or consciously shipping unsigned with risk accepted).  
- [ ] Supabase auth callback URLs include the deployed hostnames.  
- [ ] Legal/license copy updated if this is a **public** release.

**Related:** `docs/esi-desktop-download-security.md`, `docs/esi-environments-test-vs-main.md`, `new/desktop/docs/DUAL_CHANNEL_RELEASE_CHECKLIST.md`, `new/desktop/docs/WINDOWS_SIGNING_AND_BRANDING.md`.
