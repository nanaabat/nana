# Deploy OOO Core on Render (primary host for esi-test)

**Primary** OOO Core URL for esi-test: `https://ooo-esi-test.onrender.com`  
(Canonical: `new/esi/lib/config/ooo-hosts.ts`. Fly is secondary/manual — see [deploy-ooo-core-fly.md](deploy-ooo-core-fly.md).)

Prod / tryesi uses a **separate** service: `https://ooo-esi-main.onrender.com`.

Related: [deploy-ooo-core-fly.md](deploy-ooo-core-fly.md) · [esi-test-ooo-go-live.md](../../new/esi/docs/esi-test-ooo-go-live.md)

---

## Pick a plan

| Plan | Cost | `/data` persistence | Good for |
|------|------|---------------------|----------|
| **Free** | $0 | Ephemeral (resets on redeploy) | Quick smoke test, health checks |
| **Starter + 1 GB disk** | ~$7/mo | Yes | Real Rhino + esi-test sync |

Free tier **spins down** after ~15 min idle — first Rhino request may take 30–60s to wake. Starter stays warm.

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

For **each** service:

1. Render → the service → **Settings** → **Deploy Hook** → copy URL.
2. GitHub → repo **Settings → Secrets and variables → Actions** → set the matching secret above.
3. Push under `ooo/` to `staging` deploys test; to `main` deploys prod. `.github/workflows/ooo-core-render-deploy.yml` selects the hook.
4. Manual run: **Actions → OOO Core deploy → Run workflow**, pick `tier` (`test` or `main`).

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `/health` 502 / timeout | Free tier waking up — wait 60s and retry |
| Rhino `connection refused` | Wrong `ESI_OOO_CORE_URL` on Vercel — redeploy |
| `401` on Core API | `OOO_CORE_AUTH_SECRET` mismatch between Render and Vercel |
| Chronicle “empty” after redeploy | Free plan has no disk — use Starter + disk or Fly volume |

---

## Switch back to Fly later

Set Vercel URLs back to `https://ooo-esi-test.fly.dev` and redeploy. Supabase **esi-test** project unchanged.
