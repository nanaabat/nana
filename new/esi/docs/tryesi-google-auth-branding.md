# Google sign-in branding for tryesi.com

Goal: Google shows **"Continue to auth.tryesi.com"** (or **Esi**) instead of `etboiirlkvsrlfgwwsaj.supabase.co`.

---

## Automated setup (from `new/esi`)

### 1. Create a Supabase access token

1. Open https://supabase.com/dashboard/account/tokens
2. **Generate new token** with scopes:
   - `auth_config_write`
   - `custom_domain_write`
3. Add to `new/esi/.env.local` (gitignored):

   ```
   SUPABASE_ACCESS_TOKEN=sbp_...
   ```

### 2. DNS (already done if you ran the script)

```powershell
cd new\esi
node scripts/configure-godaddy-dns-for-supabase-auth.mjs
```

Creates **CNAME** `auth` → `etboiirlkvsrlfgwwsaj.supabase.co`.

### 3. Run the full branding setup

```powershell
cd new\esi
node scripts/setup-tryesi-auth-branding.mjs
```

This will:

- Register `auth.tryesi.com` with Supabase
- Add any TXT verification records to GoDaddy
- Poll until SSL is ready, then activate the custom hostname
- Set production **Site URL** → `https://tryesi.com`
- Merge redirect URL wildcards (tryesi.com, esi-test, esi-main, localhost)

If DNS is still propagating, re-run later:

```powershell
node scripts/setup-tryesi-auth-branding.mjs --skip-dns --activate-only
```

### 4. Google Cloud OAuth (manual — required for app name "Esi")

Supabase’s built-in Google app always shows a Supabase domain. Use **your own** OAuth client:

1. https://console.cloud.google.com/apis/credentials
2. **OAuth consent screen**
   - App name: **Esi**
   - User support email: your email
   - **Authorized domains:** `tryesi.com`
3. **Create credentials** → OAuth client ID → **Web application**
4. **Authorized redirect URIs** (keep all that apply):

   | URI | Environment |
   |-----|-------------|
   | `https://auth.tryesi.com/auth/v1/callback` | **Production (tryesi.com)** |
   | `https://etboiirlkvsrlfgwwsaj.supabase.co/auth/v1/callback` | Production fallback |
   | `https://yxpoedffiylcjpbhzumt.supabase.co/auth/v1/callback` | **esi-test** |
   | `https://esi-main.vercel.app/auth/callback` | Optional legacy |

5. **Authorized JavaScript origins:**

   ```
   https://tryesi.com
   https://www.tryesi.com
   https://auth.tryesi.com
   https://esi-test.vercel.app
   https://esi-main.vercel.app
   ```

6. Supabase → **Authentication → Providers → Google** (both projects)
   - Enable **Use your own OAuth credentials**
   - Paste **Client ID** and **Client Secret**

   Or: `node scripts/sync-supabase-google-oauth.mjs`

### 5. Point the app at the custom auth domain

After `auth.tryesi.com` is **active**, update `.env.main.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://auth.tryesi.com
```

Then sync and redeploy production:

```powershell
node scripts/sync-esi-main-vercel-env.mjs
# Redeploy esi-main (Vercel dashboard or git push to main)
```

### 6. Verify

```powershell
node scripts/verify-tryesi-dns.mjs
curl https://auth.tryesi.com/auth/v1/health
```

Sign in at https://tryesi.com/login — Google should show **auth.tryesi.com** (and **Esi** if step 4 is done).

---

## Sync auth URLs only (no custom domain)

```powershell
SUPABASE_ACCESS_TOKEN=sbp_... node scripts/sync-supabase-auth-urls.mjs --project-ref etboiirlkvsrlfgwwsaj --site-url https://tryesi.com
```

---

## Requirements

| Item | Notes |
|------|--------|
| Supabase paid plan | Custom domains are a paid add-on |
| GoDaddy API keys | In `.env.local` as `GODADDY_API_KEY` / `GODADDY_API_SECRET` |
| Production ref | `etboiirlkvsrlfgwwsaj` (do not use esi-test ref on tryesi.com) |
