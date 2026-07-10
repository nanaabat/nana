# Supabase schema parity: esi-test → esi-main (tryesi.com)

**Why:** `esi-test.vercel.app` and `tryesi.com` (esi-main) use **different** Supabase projects. Migrations applied only on test leave production broken.

## Files

| File | Purpose |
|------|---------|
| `schema-parity-inventory.sql` | Checklist + fingerprints — run on **both** projects |
| `esi-main-full-parity-catchup.sql` | All 59 migrations (ordered), policies made re-runnable |
| `esi-main-ooo-catchup.sql` | Narrow OOO-only fix (already applied on main) |

Skipped from full catch-up: `20260320140000_drop_desktop_tables.sql` (destructive). Desktop tables are recreated by the restore migration if missing.

## Procedure

### A. Baseline on esi-test
1. Supabase → **esi-test** project → SQL Editor  
2. Run `schema-parity-inventory.sql`  
3. Copy the **checklist row** and both **fingerprint** strings (save in a note)

### B. Catch up esi-main (PRODUCTION)
1. Supabase → **esi-dev** → branch **main** → SQL Editor  
2. Paste **entire** `esi-main-full-parity-catchup.sql` → Run  
3. If a statement errors mid-script: note the `-- >>> filename` marker above the failure, fix/skip that piece, re-run (idempotent for most objects)

**Note:** An earlier catch-up build wrongly emitted `on public.storage` (should be `storage.objects`). Use the regenerated file only — `Bad 'on public.storage'` must be 0.

### C. Verify
1. On **esi-main**, run `schema-parity-inventory.sql` again  
2. Compare fingerprints to esi-test — table/function lists should match (extra tables on one side = still out of sync)

## Ongoing (prevent drift)

Prefer one of:
- `supabase db push` linked to **each** project after merging migrations, or  
- Always run new `supabase/migrations/*.sql` on **test first**, then **main**, before shipping to tryesi.com
