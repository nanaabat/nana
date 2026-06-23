# Esi main — version switch reference

Use this when you want to **swap what runs on https://esi-main.vercel.app** between the saved pre–scroll-story build and the current scroll-story build.

---

## What is live where

| Label | Git branch | Commit (as of 2026-06-14) | What it is |
|-------|------------|---------------------------|------------|
| **Saved (previous main)** | `saved/esi-main-vercel-2026-06-14` | `1e179c8` | Studio Time Machine + deploy scripts — **no** landing scroll story |
| **Current (scroll story)** | `production` | `3c8eaa3` (and newer) | Hero handoff → CAD beats → 2D sketch → 3D extrude |

**Vercel project:** `esi-main` → **https://esi-main.vercel.app**  
**Git remote:** `origin` → `https://github.com/nanaabat/nana.git`

---

## Tell the system / agent to deploy a version

Copy one of these **exact phrases** when you are ready:

### Go back to the previous esi-main (before scroll story)

> Deploy **`saved/esi-main-vercel-2026-06-14`** to **esi-main.vercel.app** (production branch). Keep the scroll-story work on `production` — do not delete it.

### Keep / redeploy the scroll-story version (current localhost)

> Deploy **`production`** branch (latest) to **esi-main.vercel.app**.

### Only preview the old version (do not change production)

> Deploy branch **`saved/esi-main-vercel-2026-06-14`** to **esi-test.vercel.app** for comparison.

---

## Manual steps (maintainer)

From repo root (`nana/`):

```bash
git fetch origin
```

### Restore previous main on production

```bash
git checkout production
git reset --hard saved/esi-main-vercel-2026-06-14
git push origin production --force-with-lease
```

Wait for Vercel **esi-main** production deploy to finish, then smoke-check https://esi-main.vercel.app

### Restore scroll-story main on production

```bash
git checkout production
git reset --hard origin/production   # or a specific commit, e.g. 3c8eaa3
git push origin production --force-with-lease
```

> Prefer **`--force-with-lease`** over `--force` so you do not overwrite someone else’s push by accident.

---

## Vercel dashboard (alternative)

1. Open [Vercel](https://vercel.com) → project **esi-main**
2. **Deployments** → find the deployment for commit `1e179c8` (saved) or `3c8eaa3` (scroll story)
3. **⋯ → Promote to Production**

This does not move Git branches; it only points the live URL at that build. Use Git + push when you want branches and deploys to stay aligned.

---

## Related environments

| URL | Branch (typical) | Vercel project |
|-----|------------------|----------------|
| https://esi-test.vercel.app | `staging` | `esi-test` |
| https://esi-main.vercel.app | `production` | `esi-main` |

See `docs/esi-environments-test-vs-main.md` for the full test vs main model.

---

## Change log

| Date | Action |
|------|--------|
| 2026-06-14 | Saved live main as `saved/esi-main-vercel-2026-06-14` @ `1e179c8`; shipped scroll story on `production` @ `3c8eaa3` |
