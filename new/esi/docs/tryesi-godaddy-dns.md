# tryesi.com — GoDaddy → Vercel (esi-main)

**Problem today:** `tryesi.com` shows GoDaddy **“Coming Soon”** because DNS still points at GoDaddy parking IPs (`76.223.x`, `13.248.x`), not Vercel.

**Goal:** `tryesi.com`, `www.tryesi.com`, and **`p4x2q8.tryesi.com`** (opaque admin preview) → **esi-main** on Vercel.

See [`PRODUCTION_PREVIEW.md`](PRODUCTION_PREVIEW.md) for the test → beta → tryesi.com release train.

---

## Option A — Automated (recommended)

### 1. Create GoDaddy API keys

1. Sign in at [developer.godaddy.com/keys](https://developer.godaddy.com/keys)
2. **Create New API Key** → Environment: **Production**
3. Copy **Key** and **Secret** (secret shown once)

### 2. Turn off GoDaddy “Coming Soon” site

1. [dcc.godaddy.com](https://dcc.godaddy.com) → **My Products** → **tryesi.com**
2. If you see **Website** or **Coming Soon** → **Manage** → **Remove** / turn off
3. Or: **Domain Settings** → disable **Forwarding** to a parking page

### 3. Run the script (from `new/esi`)

```powershell
cd new\esi
$env:GODADDY_API_KEY = "your_key"
$env:GODADDY_API_SECRET = "your_secret"
node scripts/configure-godaddy-dns-for-vercel.mjs --dry-run
node scripts/configure-godaddy-dns-for-vercel.mjs
node scripts/verify-tryesi-dns.mjs
```

**Do not commit API keys.** Use env vars only.

---

## Option B — Manual DNS in GoDaddy

1. [dcc.godaddy.com](https://dcc.godaddy.com) → **tryesi.com** → **DNS** (or **Manage DNS**)
2. **Delete** existing `@` **A** records that point to GoDaddy parking IPs
3. **Add** record:

   | Type | Name | Value | TTL |
   |------|------|-------|-----|
   | **A** | `@` | `76.76.21.21` | 600 (or default) |

4. **Delete** `www` **CNAME** → `tryesi.com` (if present)
5. **Add** record:

   | Type | Name | Value | TTL |
   |------|------|-------|-----|
   | **CNAME** | `www` | `cname.vercel-dns.com` | 600 |

6. Turn off **Coming Soon** / **Website Builder** (same as Option A step 2)
7. Wait 5–30 minutes, then run `node scripts/verify-tryesi-dns.mjs`

---

## Option C — Vercel nameservers (alternative)

Use only if you want Vercel to manage all DNS:

| Nameserver |
|------------|
| `ns1.vercel-dns.com` |
| `ns2.vercel-dns.com` |

GoDaddy → Domain → **Nameservers** → **Change** → **Enter my own** → paste above.

---

## Verify on Vercel

- Dashboard: [esi-main domains](https://vercel.com/turksonnanaabaa-3361s-projects/esi-main/settings/domains)
- Both `tryesi.com` and `www.tryesi.com` should show **Valid**

CLI:

```bash
npx vercel domains inspect tryesi.com
```

---

## After DNS works

1. Sync Supabase auth redirects (both DBs):

   ```bash
   SUPABASE_ACCESS_TOKEN=sbp_... node scripts/sync-supabase-auth-urls.mjs --project-ref yxpoedffiylcjpbhzumt
   SUPABASE_ACCESS_TOKEN=sbp_... node scripts/sync-supabase-auth-urls.mjs --project-ref etboiirlkvsrlfgwwsaj
   ```

2. Set production Supabase **Site URL** → `https://tryesi.com`

**Google sign-in branding:** [`docs/tryesi-google-auth-branding.md`](tryesi-google-auth-branding.md) — `auth.tryesi.com` + custom Google OAuth app name "Esi".
3. Smoke: https://tryesi.com/echo , https://tryesi.com/login

---

## Information to provide (if asking someone else to run Option A)

| Item | Where |
|------|--------|
| GoDaddy API Key | developer.godaddy.com/keys |
| GoDaddy API Secret | same (one-time) |
| Domain | `tryesi.com` (already in your account) |
| Vercel project | `esi-main` (domains already attached) |

No changes needed on Vercel — only GoDaddy DNS + disable parking site.
