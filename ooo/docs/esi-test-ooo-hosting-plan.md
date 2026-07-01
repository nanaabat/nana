# esi-test ↔ OOO — Hosted Time Machine Plan

**Goal:** `https://esi-test.vercel.app` Time Machine shows **the same versions and branches** as OOO in Rhino — **without** running `cargo serve` on every laptop. Downloading OOO (Rhino plugin or Esi Desktop) should **auto-configure** the connection to esi-test.

**Test host:** `esi-test` Vercel project → `https://esi-test.vercel.app` (branch `staging`)  
**Not production:** `esi-main` stays unchanged until test passes.

Related: [esi-ooo-connect-plan](esi-ooo-connect-plan.md) · [esi-environments](../../new/esi/docs/esi-environments-test-vs-main.md) · [ADR-012](decisions/012-vault-binding-and-esi.md)

---

## Problem today (why it feels “asleep”)

```
Rhino OooConnect → 127.0.0.1:8080  ← you must start this manually
Esi session      → ESI_OOO_CORE_URL=http://127.0.0.1:8080
Time Machine     → ooo_moments in Supabase (only if local sync ran)
```

If Core is not running → **“target machine actively refused it (127.0.0.1:8080)”**.

OOO does **not** run inside Vercel. Esi web is on Vercel; **OOO Core must be hosted elsewhere** (always-on container/VM).

---

## Target architecture (always online)

```mermaid
flowchart LR
  subgraph UserPC["Tester machine"]
    Rhino["OOO for Rhino"]
    Desktop["Esi Desktop"]
    Config["~/.esi/config.json"]
  end

  subgraph EsiTest["esi-test.vercel.app"]
    Web["Next.js UI + Time Machine"]
    API["API: session, moments, rhino/setup"]
    SB["Supabase test project"]
  end

  subgraph Hosted["OOO Core (always on)"]
    Core["ooo-cli serve + TLS"]
    Store[".ooo-data / S3 volume"]
  end

  Desktop -->|sign-in handoff| API
  Rhino -->|Bearer JWT| API
  API -->|ooo_endpoint| Rhino
  Rhino -->|records| Core
  Rhino -->|mirror moments| API
  API --> SB
  Web --> SB
  Core --> Store
```

**One rule:** After sign-in, **`GET /api/ooo/session`** returns `ooo_endpoint: https://ooo-test.yourdomain.com` (hosted), not localhost.

---

## What “auto configure on download” means

| Download | Auto-config (target) | Today |
|----------|----------------------|--------|
| **Esi Desktop** (esi-test build) | Installer embeds `https://esi-test.vercel.app` via `esi-web-default.json`; sign-in writes tokens | **Works** — see `new/desktop/docs/WEB_BASE_URL.md` |
| **OOO for Rhino** (.rhp) | Post-install or first-run: fetch `/api/rhino/setup` → write `~/.esi/config.json` | **Manual** — setup script from `/connect/rhino` |
| **Combined “Get OOO” page** | One esi-test page: Desktop + Rhino plugin + “Authorize this PC” button | **`/get-ooo`** |

### Rhino auto-config (planned)

1. User signed in on **esi-test** → clicks **“Authorize Rhino on this PC”**
2. Server returns short-lived token + writes cookie OR downloads `esi-rhino-setup.ps1` (today)
3. **Better (Phase 2):** Custom URL scheme `esi://rhino-setup?token=…` or small **OOO Setup.exe** that:
   - Writes `%USERPROFILE%\.esi\config.json` with `appUrl` + `accessToken`
   - Copies `.rhp` to `%APPDATA%\McNeel\Rhinoceros\8.0\Plug-ins\` (or opens Rhino Package Manager link)
4. Rhino plugin reads config — **no `ESI_APP_URL` env var**, no manual token copy

### Desktop auto-config (mostly done)

- Test desktop CI sets `ESI_WEB_BASE_URL=https://esi-test.vercel.app`
- OAuth / desktop auth handoff → Supabase token on device
- **Gap:** Desktop does not yet install Rhino plugin — separate download

---

## Sync: OOO versions → esi-test Time Machine

**Truth:** OOO Core (`records.jsonl` per vault)  
**Mirror:** Supabase `ooo_moments` + `ooo_timeline_lanes` (metadata only — no mesh)  
**UI:** Studio Time Machine — **Live · OOO** (`TimeMachineMomentsDisplay`)

| Step | Where |
|------|--------|
| Record in Rhino | OOO Core (hosted) |
| Mirror | `POST /api/ooo/chronicle/moments` |
| Display | `GET /api/studio/chronicle` → `ooo_moments` |
| Pulse | `ooo_moments.recorded_at` → Activity heatmap |

**Requirement:** Hosted Core + test Supabase migrations applied + vault linked on connect.

---

## Phased rollout (test as time goes on)

### Phase 0 — Local proof (you are here)

- [x] OOO Core local `:8080`
- [x] Esi local `:3000`
- [x] `OooConnect`, moments API, Time Machine UI (code)
- [ ] Apply migrations on **test Supabase**: `20260617120000_paid_beta.sql`, `20260618120000_ooo_connect.sql`

**Pass:** Local Studio shows Live · OOO after Rhino records.

---

### Phase 1 — Host OOO Core for esi-test (no more localhost)

**Deploy** `ooo-cli serve` to **Fly.io** (chosen):

| Artifact | Location |
|----------|----------|
| Dockerfile | `ooo/Dockerfile` |
| Fly config | `ooo/fly.toml` |
| Runbook | [deploy-ooo-core-fly.md](deploy-ooo-core-fly.md) |

Alternatives (Railway / VPS) work the same way — persistent volume for `.ooo-data`, TLS, always-on.

**Configure esi-test Vercel env (Production + Preview):**

```env
NEXT_PUBLIC_APP_URL=https://esi-test.vercel.app
ESI_OOO_CORE_URL=https://ooo-esi-test.fly.dev
NEXT_PUBLIC_ESI_OOO_CORE_URL=https://ooo-esi-test.fly.dev
ESI_RHINO_PLUGIN_RELEASE_BASE_URL=https://github.com/nanaabat/nana/releases/download/rhino-beta/
ESI_BETA_REQUIRE_SUBSCRIPTION=1
SUPABASE_SERVICE_ROLE_KEY=...   # test project
STRIPE_*=...                    # test/sandbox if billing on
```

**Redeploy esi-test** after env change.

**Pass:**

- `curl https://ooo-test.../health` → ok
- Signed-in `https://esi-test.vercel.app/api/ooo/session` → `ooo_endpoint` is **hosted URL**, not 127.0.0.1
- Rhino **without** local `cargo serve` → `OooConnect` succeeds

---

### Phase 2 — esi-test Time Machine live for testers

1. Tester: sign in on esi-test → `/connect/rhino` → authorize PC
2. Install/update Rhino plugin (deploy script or release asset on GitHub)
3. `OooConnect` → links vault → records
4. Open `https://esi-test.vercel.app/studio` → **Live · OOO** + branches

**Pass:** Two testers, same project invite (later), see same moment list (after Phase 4).

**Weekly check:** Moment count on Studio = record count in hosted Core for that `vault_id`.

---

### Phase 3 — One “Get OOO” download experience

Single esi-test page **`/get-ooo`** (or expand `/connect/rhino`):

| Asset | Action |
|-------|--------|
| Esi Desktop (test channel) | Existing `/download/desktop` |
| OOO for Rhino `.rhp` | Host on GitHub Release or `/api/rhino/download` |
| **Authorize this computer** | One click → config.json (no PowerShell for normies) |
| Checklist | “Install → Authorize → OooConnect → Open Studio” |

**Pass:** New tester from zero → Time Machine shows moments in **&lt; 15 min** without you on a call.

---

### Phase 4 — Collaborators & forks (exact memory online)

| Feature | Purpose |
|---------|---------|
| Hosted Core **JWT** per user/project | Collaborator pulls same chronicle |
| Esi **project members** | Invite → same `vault_id` |
| **Fork** API | New vault + copy lineage + license field |
| Download `.3dm` + anchor | Open on collaborator machine → same history from Core |

**Pass:** Invited user downloads/opens → Time Machine matches owner’s branch structure.

---

## esi-test configuration checklist

### Supabase (test project only)

- [ ] Auth redirect: `https://esi-test.vercel.app/auth/callback`
- [ ] Migrations: paid_beta + ooo_connect
- [ ] `SUPABASE_SERVICE_ROLE_KEY` in Vercel (server only)

### Vercel project `esi-test`

- [ ] Production branch = `staging`
- [ ] `NEXT_PUBLIC_APP_URL=https://esi-test.vercel.app`
- [ ] `ESI_OOO_CORE_URL` = hosted OOO URL (Phase 1)
- [ ] Stripe **test** keys if testing billing
- [ ] `ESI_DESKTOP_RELEASE_BASE_URL` if desktop downloads from GitHub releases

### Hosted OOO Core

- [ ] TLS certificate
- [ ] Persistent volume for project data
- [ ] Health check monitored (Uptime Kuma / provider dashboard)
- [ ] Backup strategy for `.ooo-data` (even beta)

### Rhino plugin release

- [ ] Build `.rhp` in CI or manual `deploy-plugin.ps1`
- [ ] Version pin in esi-test download page
- [ ] Plugin talks to `session.ooo_endpoint` from esi-test (not hardcoded localhost)

---

## Testing schedule (honest beta)

| Week | Focus | Success metric |
|------|--------|----------------|
| **W0** | Phase 0 local | OooConnect + Studio Live · OOO locally |
| **W1** | Phase 1 hosted Core | No localhost; esi-test session API correct |
| **W2** | Phase 2 you + 1 friend | 2 vaults, moments on esi-test Studio |
| **W3** | Phase 3 download UX | Friend self-serves via `/connect/rhino` |
| **W4** | Pulse + paid beta | Activity heatmap moves; Stripe test checkout |
| **W5+** | Phase 4 invite | Same vault, two machines, same timeline |

Log in a simple spreadsheet: `vault_id`, `esi_project_id`, moment count (Rhino vs Studio), pass/fail Land.

---

## Naming: “OOO works online”

| User says | Means technically |
|-----------|-------------------|
| “OOO is online” | Hosted Core health OK + esi-test session `ready: true` |
| “My project is on Esi” | `ooo_vault_links` row exists |
| “Time Machine is live” | `ooo_moments.length > 0` on Studio |
| “I don’t need to start anything” | No local `cargo serve`; only Rhino + internet |

**Marketing (esi-test):** *“Sign in at esi-test, authorize Rhino once, connect — your timeline builds in the cloud.”*

---

## What NOT to do on esi-test yet

- Do not point test at **production** Supabase or Stripe live keys
- Do not promise collaborator/fork parity until Phase 4
- Do not host OOO Core on Vercel serverless
- Do not skip migrations — Time Machine stays empty without `ooo_moments`

---

## Immediate next actions (in order)

1. **Deploy** OOO Core to Fly — [deploy-ooo-core-fly.md](deploy-ooo-core-fly.md)
2. **Apply** `20260618120000_ooo_connect.sql` on **test Supabase**
3. **Set** `ESI_OOO_CORE_URL` on Vercel esi-test → redeploy
4. **Verify** `https://esi-test.vercel.app/api/ooo/session` (signed in)
5. **Re-run** `/get-ooo` on esi-test → **Authorize this PC** → `OooConnect` in Rhino
6. **Confirm** `https://esi-test.vercel.app/studio` shows Live · OOO

---

## File map (what we already built)

| Piece | Location |
|-------|----------|
| Moment mirror API | `new/esi/app/api/ooo/chronicle/moments` |
| Vault link API | `new/esi/app/api/ooo/projects/link` |
| Rhino setup API | `new/esi/app/api/rhino/setup` |
| Time Machine (OOO) | `new/esi/components/studio/TimeMachineMomentsDisplay.tsx` |
| Connect page | `new/esi/app/(app)/connect/rhino` |
| Sidebar link | `new/esi/components/layout/Sidebar.tsx` |
| Rhino sync | `ooo/connectors/.../EsiPlatformClient.cs` |
| Session endpoint | `new/esi/app/api/ooo/session` |

---

## Open decisions (resolved for Phase 1)

1. **Where to host OOO Core?** → **Fly.io** — see [deploy-ooo-core-fly.md](deploy-ooo-core-fly.md) (`Dockerfile`, `fly.toml`)
2. **One shared Core for all test users** vs per-tenant later? → **One shared Core** for esi-test beta
3. **Rhino plugin delivery:** GitHub Release vs bundled installer? → GitHub Release + `/get-ooo` page (TBD release URL)
4. **Billing on esi-test:** Stripe test mode only until main promotion? → **Yes**

When Phase 1 URL exists, add it to this doc’s env block and treat esi-test as the **canonical** OOO online testbed until promotion to esi-main.
