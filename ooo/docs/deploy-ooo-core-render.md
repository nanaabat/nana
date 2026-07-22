# Deploy OOO Core on Render (primary host for esi-test)

**Primary** OOO Core URL for esi-test: `https://ooo-esi-test.onrender.com`  
(Canonical: `new/esi/lib/config/ooo-hosts.ts`. Fly is secondary/manual; see [deploy-ooo-core-fly.md](deploy-ooo-core-fly.md).)

Prod / tryesi uses a **separate** service: `https://ooo-esi-main.onrender.com`.

Related: [deploy-ooo-core-fly.md](deploy-ooo-core-fly.md) · [esi-test-ooo-go-live.md](../../new/esi/docs/esi-test-ooo-go-live.md)

---

## Pick a plan

| Plan | Cost | `/data` persistence | Good for |
|------|------|---------------------|----------|
| **Free** | $0 | Ephemeral (resets on redeploy) | Quick smoke test, health checks |
| **Starter + 1 GB disk** | ~$7/mo | Yes | Real Rhino + esi-test sync |

Free tier **spins down** after ~15 min idle; first Rhino request may take 30-60s to wake. Starter stays warm.

---

## One-time setup (Dashboard)

1. [render.com](https://render.com) → sign in with GitHub.
2. **New** → **Blueprint** → connect repo `nanaabat/nana`.
3. Render detects `ooo/render.yaml`. Confirm **root** is `ooo/`.
4. Set **OOO_CORE_AUTH_SECRET** when prompted (same value as Vercel `ESI_TEST_OOO_CORE_AUTH_SECRET` / local secret).
5. For persistent data: edit the blueprint to use `plan: starter` and uncomment the `disk` block in `render.yaml`, then apply.
6. **Apply** → wait for deploy.

Verify:

```bash
curl -sS https://ooo-esi-test.onrender.com/health
```

Expect JSON with `status: ok` (or similar).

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

Also required for wait + auto-rollback:

| Secret | Purpose |
|--------|---------|
| `RENDER_API_KEY` | Poll deploy status; `POST /v1/services/{id}/rollback` |
| `RENDER_OOO_CORE_SERVICE_ID` | Render service id for `ooo-esi-test` |
| `RENDER_OOO_CORE_MAIN_SERVICE_ID` | Render service id for `ooo-esi-main` |

For **each** service:

1. Render → the service → **Settings** → **Deploy Hook** → copy URL.
2. GitHub → repo **Settings → Secrets and variables → Actions** → set the matching secret above.
3. Push under `ooo/` to `staging` deploys test; to `main` deploys prod. `.github/workflows/ooo-core-render-deploy.yml` selects the hook.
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

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `/health` 502 / timeout | Free tier waking up - wait 60s and retry |
| Rhino `connection refused` | Wrong `ESI_OOO_CORE_URL` on Vercel - redeploy |
| `401` on Core API | `OOO_CORE_AUTH_SECRET` mismatch between Render and Vercel |
| Chronicle “empty” after redeploy | Free plan has no disk - use Starter + disk or Fly volume |
| CI rolled back after deploy | Bad binary or missing `trace_persist` - fix commit, confirm test `/health`, redeploy |
| Main blocked by test gate | Repair `ooo-esi-test` first, or emergency `skip_test_gate=true` |

---

## Switch back to Fly later

Set Vercel URLs back to `https://ooo-esi-test.fly.dev` and redeploy. Supabase **esi-test** project unchanged.
