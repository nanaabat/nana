# Recover Supabase **esi-test** (keep this project — do not switch to esi-dev)

Project ref: **`yxpoedffiylcjpbhzumt`** (URL in `.env.test.local`).

Use this when esi-test is **Unhealthy**, disk **8/8 GB**, Storage UI times out, or Auth fails — without moving Vercel to another Supabase project.

---

## What broke

- **Disk full** + **Disk IO budget** on Nano → Postgres CPU ~90%+, API Gateway errors.
- Heavy **Rhino viewport PNGs** and **state-files** uploads during testing.
- Supabase platform incidents can block **Pause / Restart** in the dashboard.

---

## Recovery order

### 1. Unblock the project (pick one)

| Option | Action |
|--------|--------|
| **A. Support** | Dashboard → **Contact support**. Project ID `yxpoedffiylcjpbhzumt`. Ask: pause project or increase disk / upgrade compute. |
| **B. Retry dashboard** | **Settings → General** → **Pause** → wait 2 min → **Restore** (retry when [status.supabase.com](https://status.supabase.com) is green). |
| **C. Upgrade esi-test only** | **Upgrade to Pro** on **esi-test** (not the whole org) → **Compute and Disk** → 16 GB disk. ~$25/mo — only this project. |

### 2. Free disk (SQL Editor — not Storage UI)

When SQL Editor loads, run from `new/esi/scripts/esi-test-free-disk.sql`:

**First** (biggest win — Rhino viewport PNGs):

```sql
delete from storage.objects
where bucket_id = 'state-files'
  and name like '%/ooo-viewports/%';
```

**Then** (orphans):

```sql
-- full query in esi-test-free-disk.sql step 3
```

Or from your machine (when API responds):

```powershell
cd new\esi
node scripts/cleanup-state-files-storage.mjs --dry-run
node scripts/cleanup-state-files-storage.mjs --execute
```

### 3. Confirm healthy

- **Authentication → Users** loads (no timeout).
- **Compute and Disk** &lt; 8 GB.
- [esi-test.vercel.app/login](https://esi-test.vercel.app/login) — Google sign-in works.

### 4. Keep esi-test on Vercel (no esi-dev)

Do **not** change `NEXT_PUBLIC_SUPABASE_URL` to esi-dev. Keep existing esi-test keys in:

- Vercel **esi-test** env vars
- GitHub `ESI_TEST_*` secrets
- `new/esi/.env.test.local`

Redeploy only after disk is freed.

---

## Prevent a repeat

| Habit | Why |
|-------|-----|
| Run viewport PNG delete monthly on test | PNGs pile up fast |
| Use **localhost** + local OOO Core for heavy Rhino days | See `ooo/docs/mvp1a-live-test-prep.md` |
| Starter disk or Pro on esi-test before beta traffic | Nano is for demos, not load tests |

---

## OOO Core host (separate from Supabase)

Supabase recovery does **not** fix Fly. If Fly trial ended, deploy OOO Core on **Render**:

[ooo/docs/deploy-ooo-core-render.md](../../../ooo/docs/deploy-ooo-core-render.md)

Then set `ESI_OOO_CORE_URL` to `https://ooo-esi-test.onrender.com` on Vercel.
