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
| **C. Upgrade esi-test only** | **Settings → Compute and Disk** → change **Nano → Micro** (or **Small** for beta traffic). Bump disk to **16 GB** if near 8 GB. ~$25/mo project Pro + compute — only this project. |

### 1b. Upgrade compute now (94% Disk IO budget)

When **Infrastructure** shows **Disk IO Budget** above ~80% on **Nano**, upgrade before Auth/Storage time out:

1. Supabase dashboard → project **esi-test** (`yxpoedffiylcjpbhzumt`).
2. **Settings → Subscription** — ensure this project is on **Pro** (not org-wide if you only need test).
3. **Settings → Compute and Disk**:
   - **Compute size:** **Nano → Micro** (minimum for stable IO) or **Small** if Rhino/viewport testing is heavy.
   - **Disk:** **16 GB** if usage is above ~6 GB.
4. Confirm restart completes; **Infrastructure** should show IO budget well below 80%.
5. Run viewport cleanup anyway (`scripts/esi-test-free-disk.sql` step 1) so disk does not fill again.

Repeat on **production** Supabase (esi-main DB) if that project is also on Nano — same path, production project ref.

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
