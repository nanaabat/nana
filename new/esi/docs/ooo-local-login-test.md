# OOO MVP 1 + Esi — local login test

How sign-in connects to the **OOO MVP 1** engine on localhost.

## What happens on login

```
Sign in (Esi web)
    → Supabase session cookie
    → GET /api/ooo/session  (mvp1_ship + ooo_endpoint + engine_profiles)
    → Studio Time machine → Memory engine: OOO MVP 1 (dropdown + Ask)
    → Open vault → same control on Chronicle (inline)
```

Rhino (next): connector reads the same session → `OooConnect` uses `ooo_endpoint` from Esi.

## 1. Start both services

**Terminal A — OOO Core**

```powershell
cd C:\Users\nanaa\OneDrive\Desktop\nana\ooo
cargo run -p ooo-cli -- serve --port 8080
```

Check: http://127.0.0.1:8080/health → `{"status":"ok"}`

**Terminal B — Esi web**

```powershell
cd C:\Users\nanaa\OneDrive\Desktop\nana\new\esi
npm run dev
```

Open: http://localhost:3000

## 2. Configure `.env.local` (real sign-in)

Copy from `.env.example` and set at minimum:

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
ESI_OOO_CORE_URL=http://127.0.0.1:8080
NEXT_PUBLIC_ESI_OOO_CORE_URL=http://127.0.0.1:8080
```

In **Supabase → Auth → URL Configuration**, add redirect URL:

`http://localhost:3000/auth/callback`

Restart `npm run dev` after editing `.env.local`.

**Without Supabase:** app runs **dev preview** — OOO session works without login (`dev_preview: true`). Time machine shows *"Sign in to bind Esi"* under **OOO MVP 1**.

## 3. Sign in

1. Go to http://localhost:3000/login
2. Google or magic link
3. Land on `/studio` (or your `redirect` target)

**Pass:** Time machine bezel shows **ENG** with a dropdown trigger (e.g. **OOO MVP 1 ▾**) — open the menu to switch profiles as more engines load.

## 4. Verify APIs (optional)

While signed in, in browser DevTools → Network:

| Request | Pass |
|---------|------|
| `GET /api/me` | 200, `ooo_entitlements.modules` array |
| `GET /api/ooo/session` | 200, `ready: true`, `mvp1_ship.label` = `OOO MVP 1`, no `dev_preview` |
| `GET /api/ooo/engine-manifest` | 200, `named_bundles` |

Or PowerShell (unsigned / dev preview when Supabase unset):

```powershell
Invoke-WebRequest http://localhost:3000/api/ooo/session -UseBasicParsing | Select-Object -Expand Content
```

## 5. Time machine + Chronicle engine

1. **Studio** → Time machine dial → **Memory engine: OOO MVP 1** + profile dropdown + **Ask**
2. **Projects** → open a vault → Chronicle section → same inline control
3. Choice persists per vault (browser localStorage)

Ship profiles: **OOO MVP 1** (Echo r1) and **OOO MVP 1 · Merge room** when Merge is enabled. Moment tier is hidden during MVP 1 ship.

## 6. Rhino (MVP 1A — local Core today)

1. Build/install **OOO for Rhino** (see `ooo/connectors/ooo-for-rhino/README.md`)
2. Keep `cargo run … serve --port 8080` running
3. In Rhino: `OooConnect` → `OooShowHistory` → move objects

**Not wired yet:** Rhino auto-reading Esi session after web sign-in. Endpoint is still `OOO_API` or default `localhost:8080` — same URL Esi session exposes.

## Checklist

| Step | Pass |
|------|------|
| OOO health | ok |
| Esi loads | localhost:3000 |
| Sign in | redirect works |
| Time machine engine | ENG dropdown on bezel — pick any loaded OOO profile |
| `/api/ooo/session` | `ready: true`, `mvp1_ship` present |
| Chronicle engine | inline control on a project |

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Stuck on login | Supabase redirect URL includes `http://localhost:3000/auth/callback` |
| 401 on `/api/ooo/session` | Not signed in; go to `/login` |
| "Sign in to bind Esi" after login | Supabase vars missing from `.env.local`; restart dev server |
| No projects | Run Supabase migrations (see `docs/esi-supabase-setup.md`) |
| Engine control missing | Open **Studio** Time machine or a **project** Chronicle |
