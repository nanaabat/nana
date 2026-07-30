# Deploy OOO Core on Fly.io (esi-test — secondary)

**Secondary / legacy host.** Primary OOO Core for esi-test is **Render**: `https://ooo-esi-test.onrender.com` ([deploy-ooo-core-render.md](deploy-ooo-core-render.md), `new/esi/lib/config/ooo-hosts.ts`).

The GitHub workflow `ooo-core-fly-deploy.yml` is **manual only** (`workflow_dispatch`) so pushes do not dual-deploy with Render.

Use Fly when you need an alternate host. Same Docker image as Render.

After deploy, only set `ESI_OOO_CORE_URL` on esi-test to the Fly URL if you intentionally switch off the Render primary.

Related: [esi-test-ooo-hosting-plan](esi-test-ooo-hosting-plan.md)

---

## Prerequisites

- [Fly CLI](https://fly.io/docs/hands-on/install-flyctl/) installed and logged in (`fly auth login`)
- This repo checked out; shell in `ooo/`

---

## One-time setup

```bash
cd ooo

# Create app (skip if fly.toml app name already exists in your org)
fly apps create ooo-esi-test

# Persistent storage for vault data (pick region near testers, e.g. iad)
fly volumes create ooo_data --size 1 --region iad -a ooo-esi-test

# Build image and deploy
fly deploy -a ooo-esi-test
```

Note the public URL:

```bash
fly status -a ooo-esi-test
# HTTPS: https://ooo-esi-test.fly.dev
```

Verify:

```bash
curl -sS https://ooo-esi-test.fly.dev/health
```

---

## Wire esi-test Vercel

In Vercel project **esi-test** → Settings → Environment Variables (Production + Preview):

```env
ESI_OOO_CORE_URL=https://ooo-esi-test.fly.dev
NEXT_PUBLIC_ESI_OOO_CORE_URL=https://ooo-esi-test.fly.dev
```

Redeploy esi-test. Signed-in check:

```text
GET https://esi-test.vercel.app/api/ooo/session
→ ooo_endpoint: "https://ooo-esi-test.fly.dev"   (not 127.0.0.1)
```

---

## Tester flow (no local Core)

1. Sign in at [esi-test.vercel.app](https://esi-test.vercel.app)
2. **Get OOO** → **Authorize this PC**
3. Save `config.json` to `%USERPROFILE%\.esi\config.json` (or run auto-setup script)
4. Rhino: `OooConnect` — uses hosted Core from session
5. Studio → Time Machine → **Live · OOO**

Apply Supabase migration `20260618120000_ooo_connect.sql` on the **test** project if moments do not appear.

---

## Operations

| Task | Command |
|------|---------|
| Logs | `fly logs -a ooo-esi-test` |
| SSH | `fly ssh console -a ooo-esi-test` |
| Redeploy after code change | `fly deploy -a ooo-esi-test` from `ooo/` |
| Volume backup | `fly ssh console` → tar `/data` or use Fly volume snapshots |

**Beta security:** Hosted Core has no per-user JWT yet (Phase 4). Restrict Fly app to HTTPS only; do not expose admin endpoints. Vault ids are unguessable ULIDs.

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `connection refused` in Rhino | Check `ESI_OOO_CORE_URL` on Vercel; redeploy esi-test |
| Health check failing | `fly logs`; ensure volume mounted at `/data` |
| Empty Time Machine | Apply `ooo_connect` migration; confirm `OooConnect` linked vault |
| Token expired in `config.json` | Re-run **Authorize this PC** on `/get-ooo` |

---

## Rename app

Edit `app` in `fly.toml`, then `fly deploy -a NEW_NAME`. Update Vercel env to match new `.fly.dev` hostname.
