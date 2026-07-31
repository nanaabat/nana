# Deploy OOO Core on Render (primary host)

**Primary** OOO Core URL for esi-test: `https://ooo-esi-test.onrender.com`  
(Canonical: `new/esi/lib/config/ooo-hosts.ts`. Fly is secondary/manual; see [deploy-ooo-core-fly.md](deploy-ooo-core-fly.md).)

Prod / tryesi uses a **separate** service: `https://ooo-esi-main.onrender.com`.

Related: [deploy-ooo-core-fly.md](deploy-ooo-core-fly.md) · [esi-test-ooo-go-live.md](../../new/esi/docs/esi-test-ooo-go-live.md)

---

## Pick a plan

| Plan | Cost | `/data` persistence | Good for |
|------|------|---------------------|----------|
| **Free** | $0 | Ephemeral (resets on redeploy) | Local smoke only; not for Rhino QA |
| **Starter + 1 GB disk** (Phase B default) | ~$7/mo each | Yes | esi-test + ooo-esi-main |

Free tier **spins down** after ~15 min idle; first Rhino request may take 30-60s to wake. Starter stays warm. Phase B blueprints use Starter + disk for both tiers.

**Do not** set `numInstances > 1` while Core stores vaults on local `/data`. Render disks are single-instance only. Multi-instance needs shared storage (Phase B2).

---

## One-time setup (Dashboard)

1. [render.com](https://render.com) → sign in with GitHub.
2. **New** → **Blueprint** → connect repo `nanaabat/nana`.
3. Render detects `ooo/render.yaml` or root `render.yaml`. Confirm Docker root is `ooo/`.
4. Set **OOO_CORE_AUTH_SECRET** when prompted (same value as Vercel `ESI_TEST_OOO_CORE_AUTH_SECRET` / local secret).
5. Confirm plan is **starter**, disk mounts at `/data`, and env includes `OOO_HA_PROFILE=durable_single`.
6. **Apply** → wait for deploy.

Existing free services: the deploy workflow runs `.github/scripts/ensure-ooo-core-durable.py` (plan upgrade + disk + env) before each hook. First disk attach starts empty; export valued chronicle data before upgrading if the free `/data` had real vaults.

Verify:

```bash
curl -sS https://ooo-esi-test.onrender.com/health
curl -sS https://ooo-esi-main.onrender.com/health
```

Expect JSON with `status: ok`, `disk_writable: true`, `ha_profile: "durable_single"`, and `features.trace_persist` / `features.ha_durable_single`.

---

## Wire esi-test Vercel

**Settings → Environment Variables** (Production + Preview):

```env
ESI_OOO_CORE_URL=https://ooo-esi-test.onrender.com
NEXT_PUBLIC_ESI_OOO_CORE_URL=https://ooo-esi-test.onrender.com
```

`OOO_CORE_AUTH_SECRET` on Render must match what ESI uses to mint `core_token` (already synced via GitHub `ESI_TEST_OOO_CORE_AUTH_SECRET`).

Redeploy esi-test. Check:

```text
GET https://esi-test.vercel.app/api/ooo/session
```

Signed in → `ooo_endpoint` should be `https://ooo-esi-test.onrender.com`, not `127.0.0.1` or `.fly.dev`.

---

## CI auto-deploy (per tier)

Each Render service has its **own** deploy hook and its **own** GitHub secret. The
workflow picks the hook by branch, so test and prod never cross.

| Branch | Render service | GitHub secret | Health URL |
|--------|----------------|---------------|------------|
| `staging` | `ooo-esi-test` | `RENDER_OOO_CORE_DEPLOY_HOOK` | `https://ooo-esi-test.onrender.com` |
| `main` | `ooo-esi-main` | `RENDER_OOO_CORE_MAIN_DEPLOY_HOOK` | `https://ooo-esi-main.onrender.com` |

Also required for wait + auto-rollback + Phase B ensure:

| Secret | Purpose |
|--------|---------|
| `RENDER_API_KEY` | Poll deploy status; rollback; ensure durable disk (must be a valid Render API key; 401 skips ensure with a warning) |
| `RENDER_OOO_CORE_SERVICE_ID` | Render service id for `ooo-esi-test` |
| `RENDER_OOO_CORE_MAIN_SERVICE_ID` | Render service id for `ooo-esi-main` |

For **each** service:

1. Render → the service → **Settings** → **Deploy Hook** → copy URL.
2. GitHub → repo **Settings → Secrets and variables → Actions** → set the matching secret above.
3. Push Core image paths (`ooo/crates/**`, `ooo/Cargo.*`, `ooo/Dockerfile`, …) to `staging` deploys test; to `main` deploys prod. Connector-only changes under `ooo/connectors/**` do **not** redeploy Core (Render `buildFilter` + workflow path filters). `.github/workflows/ooo-core-render-deploy.yml` selects the hook.
4. Manual run: **Actions → OOO Core deploy → Run workflow**, pick `tier` (`test` or `main`).

---

## Phase A: health gate + auto-rollback

After each deploy hook, the workflow:

1. **Main preflight:** `ooo-esi-main` deploys only if `https://ooo-esi-test.onrender.com/health` is OK (and advertises `features.trace_persist`). Emergency override: workflow_dispatch `skip_test_gate=true`.
2. **Capture** the current live Render deploy id (rollback target).
3. **Wait** until the new Render deploy is `live` (or fail on build error).
4. **Health gate:** require `GET {core}/health` HTTP 200 with `features.trace_persist`.
5. **Auto-rollback:** if the health gate fails, call Render rollback to the previous live deploy, re-check `/health`, then **fail the GitHub job** so the bad commit is never treated as green.

Alerts today:

- Failed Actions run (email/Slack if you subscribed the repo)
- Job summary on the workflow run
- Existing Vercel cron `ooo-core-health` still pages Ops email if Core stays down

Prefer fixing forward on a new commit. Do not re-enable a bad tip and redeploy until `/health` is green on test.

Manual rollback (if CI could not): Render → service → Events → Rollback on the last known-good deploy.

---

## Phase B: durable single-instance HA

Goal for growth: Core survives redeploys and stays warm without losing chronicle data. This is **not** multi-instance yet.

| Piece | What it does |
|-------|----------------|
| Starter plan | No free-tier spin-down |
| 1 GB disk at `/data` | Vaults/pool survive redeploy |
| `OOO_HA_PROFILE=durable_single` | Advertised on `/health` |
| `OOO_REQUIRE_DISK_WRITABLE=1` | `/health` returns 503 if `/data` is not writable |
| CI ensure script | Upgrades plan, attaches disk, sets env before deploy hook |
| CI health gate | Requires `disk_writable` + `ha_profile=durable_single` |

Manual ensure (optional):

```bash
RENDER_API_KEY=... python3 .github/scripts/ensure-ooo-core-durable.py \
  --service-id "$RENDER_OOO_CORE_MAIN_SERVICE_ID" \
  --name ooo-esi-main
```

Then trigger a deploy so the disk mounts.

### Phase B2 (later): real multi-instance

Blocked until Core state is shared:

1. Shared RecordStore (Postgres or equivalent)
2. Shared BlobStore (S3-compatible)
3. Mist live/presence externalized or sticky WS
4. Only then: `numInstances > 1` behind Render's load balancer

Until B2, keep `numInstances: 1`. Dual-host URL failover remains an emergency lever, not the default.

### Backups

Render disk snapshots (Dashboard → Disks) or periodic offline copy of `/data`. Redeploy without a disk still means data loss.

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `/health` 502 / timeout | Free tier waking up - wait 60s and retry, or upgrade to Starter |
| `/health` **Service Suspended** (`x-render-routing: suspend`) | Service is suspended on Render (not a cold start). Resume via dashboard **Manual Deploy / Resume**, or run **Actions → OOO Core deploy → `resume_only=true`** for that tier. Requires a valid `RENDER_API_KEY`. If `suspenders` includes `billing`, fix payment first. |
| CI `Render API auth failed HTTP 401` | Rotate/create API key in Render → Account Settings → API Keys; update GitHub secret `RENDER_API_KEY`. Without this, durable ensure + auto-resume cannot run. |
| Rhino `connection refused` | Wrong `ESI_OOO_CORE_URL` on Vercel - redeploy |
| `401` on Core API | `OOO_CORE_AUTH_SECRET` mismatch between Render and Vercel |
| Chronicle empty after redeploy | Free/ephemeral `/data` - ensure Phase B disk is attached |
| CI missing `ha_profile=durable_single` | Ensure script failed or env not applied - check `RENDER_API_KEY` / service id |
| CI rolled back after deploy | Bad binary or disk not writable - fix commit, confirm test `/health`, redeploy |
| Main blocked by test gate | Repair `ooo-esi-test` first, or emergency `skip_test_gate=true` |

### Core-down remediator (suspended services)

When both `ooo-esi-test` and `ooo-esi-main` return HTML "This service has been suspended":

1. Confirm Render billing is current (billing suspend cannot be cleared by API alone).
2. Set a working `RENDER_API_KEY` in GitHub Actions secrets.
3. Run workflow_dispatch on **OOO Core deploy** with `tier=test`, `resume_only=true`, then the same for `tier=main`.
4. Verify:
   ```bash
   curl -sS https://ooo-esi-test.onrender.com/health
   curl -sS https://ooo-esi-main.onrender.com/health
   ```
   Expect `status: ok`, `disk_writable: true`, `ha_profile: "durable_single"`.
5. If resume API succeeds but plan is still free, the ensure step upgrades to Starter + `/data` on the next full deploy (not `resume_only`).

---

## Switch back to Fly later

Set Vercel URLs back to `https://ooo-esi-test.fly.dev` and redeploy. Supabase **esi-test** project unchanged.
