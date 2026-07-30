# OOO host-model sync — architecture decision

**Status:** **implemented (v1.2)** — account sync, event-driven lag, Realtime/SSE push, analytics + `ooo_events.host_model_id` column + jsonb dual-write.  
**Scope:** ESI web (tryesi), ESI Desk, Rhino, future CAD plugins  
**Related:** [ooo-host-models.md](ooo-host-models.md) · [ooo-modular-products.md](ooo-modular-products.md)

### Prod migration (required before promote)

Apply on **production** Supabase before confirming `prod_migrations_applied=true`:

- `new/esi/supabase/migrations/20260714180000_ooo_host_model_realtime_and_events_column.sql`
  - Publishes `user_preferences` to `supabase_realtime`
  - Adds nullable `ooo_events.host_model_id` + backfill from `payload`

---

## Executive answer (read this first)

**Switching the OOO host model should sync across the same signed-in account** — Web, Desk, and CAD/Rhino all follow one personal preference.

It is **not**:

| Not this | Why |
|----------|-----|
| Per-device forever | Same designer hops Rhino ↔ Desk ↔ tryesi all day; drift is product failure |
| Per-project / vault | Host model is a **tool lens**, not vault contents; teammates must not force each other’s CAD UI |
| Per-seat / license seat switcher | Seats control **billing access**; preference is personal UI capability |
| Per-session ephemeral (only) | Session override is useful for one request; durable default must survive reconnect |
| A different thing per “attribution surface” | Surfaces share one **account preference**; they differ only as **mirrors + lag** |

**Best treatment for Echo / ORWD / Mist / Inum / combos:**  
**Account-global active host model** (option A), with a thin **request/header override** for the call in flight, local file/cookie **mirrors**, and **no project pin in v1**. Stamp **who acted** and (optionally later) **which product lens wrote an event** as metadata — do not redefine “active model” as per-record vault truth.

---

## 1. Definitions — do not conflate these four axes

OOO has four nearby ideas. Mixing them causes bad sync design.

### 1.1 Active host model (product lens)

**What it is:** Which product combo the signed-in user is currently running as — a non-empty subset of `{echo, orwd, mist, inum, trace}` (31 combos + marketing versions such as Echo 1.5).

**What it controls:**

- Capability mask (`echo_capture`, `orwd_suggest`, `mist_collab`, …)
- Which UI / CAD features turn on (Land/Echo, ORWD suggest, Mist, …)
- Whether All/Trio **declared** usage caps apply to this lens
- Server gates such as `requireHostCapability` on ORWD suggest/brief

**What it is not:** Not engine protocol version, not Core auth, not “who authored the commit.”

**Code:** `new/esi/lib/ooo/host-models.ts`, `product-capabilities.ts`, `product-model-versions.ts`. Session fields: `host_models`, `active_host_model_id`, `capabilities`.

### 1.2 Setup files (machine → Core credentials)

**What they are:** Local connection pins under `~/.esi/`:

| File | Purpose |
|------|---------|
| `config.json` | Esi app URL, tokens, optional `ooo_endpoint` (Echo / desk auth bridge) |
| `orwd-setup.json` (and legacy `forward-setup.json`) | ORWD setup product pin / offline ORWD gate |
| `mist-setup.json` / `inum-setup.json` | Future product setups |
| `host-model.json` | **Preference mirror only** (`{ modelId }`) — not a Core setup |

**What they do on Connect:** Unlock talking to Esi / Core (bearer, endpoint). Core gets `core_token` + vault API calls. **Core does not get or store host-model preference.**

Switching host model must **not** require rewriting setup JSON (except optionally refreshing which features UI enables). Missing Mist setup + locked Mist combo = Mist stays off even if Core is healthy.

### 1.3 Entitlements (availability)

**What they are:** Which modules / product SKUs this deploy + user may use (`ESI_OOO_ENABLED_MODULES`, optional per-user override, `ESI_OOO_PRODUCT_SKUS`).

**What they control:** Which host-model rows are `entitled: true` vs **Locked**. They do **not** pick the active id.

### 1.4 Engine profile (Chronicle / memory bundle)

**What it is:** Named bundle pin such as `OOO-ECHO-r1` / Moment-style profiles — chronicle/merge behavior flavor.

**Where it lives today:** Often per-project localStorage (`esi_ooo_engine_profile:<projectId>`) and vault anchor `engine_profile_id`.

**Orthogonal to host model.** A user can run host model `echo_orwd` while a vault pins engine profile `OOO-ECHO-r1`. Do not sync them as one knob.

### Extra: `ooo_version` on states (legacy tier name)

Desk/web can attach `ooo_version` on states (`moment` | `echo` | `trace` | …). That is a **memory-tier / lane-adjacent field**, **not** `active_host_model_id`. Do not use `ooo_version` column as the host-model switcher store.

---

## 2. Same-account sync options (compare)

Context: one designer uses Rhino + Desk + tryesi.com on the same Esi login.

### A) Account-global preference (one switch everywhere)

**Store:** `user_preferences.preferences.ooo_host_model_id` (existing jsonb table; Desk already syncs General prefs here).

| Pros | Cons |
|------|------|
| Matches mental model: “I am in Echo+ORWD right now” | Cannot leave Desk on Echo and Rhino permanently on ORWD-only without an override |
| Fixes multi-machine and Web↔CAD drift | Needs poll/focus refresh (or later push) |
| One place for support (“what is active for this user?”) | Preferential write races if two surfaces switch at once (last write wins — acceptable) |
| Reuses existing prefs + `/api/me/preferences` patterns | Must teach sync fetches to **omit** header so account wins |

**Rank: #1 — recommended primary.**

### B) Per-surface / attribution (web vs desk vs CAD stay separate)

| Pros | Cons |
|------|------|
| Someone can intentionally run different lenses on Desk vs Rhino | Breaks the product claim that switch “just works” across surfaces |
| Avoids sync engineering | Support nightmare; users think accounts are broken |
| | Vault collaboration semantics unclear (“which model is the project on?” — none) |

**Rank: #4 — reject as primary.** Surfaces are **clients**, not identities. Preference identity is the **account**.

### C) Per-project / vault override

| Pros | Cons |
|------|------|
| Studio lead could “standardize” a vault on Echo+ORWD | Couples collaboration to personal CAD capability |
| | Entitlement mismatch (A has Mist, B doesn’t) → forced lockouts |
| | Wrong table: `project_settings` has GitHub-like controls + `models_mode` (**GitHub Models**, not OOO) |
| | Two teammates fighting the switcher |

**Rank: #3 — reject for v1.** Revisit only as **recommended hint**, not hard override.

### D) Hybrid (account default + optional project pin + local session override)

| Pros | Cons |
|------|------|
| Maximum flexibility | Three knobs; users won’t know which won |
| Header/session override is already useful for one request | Project pin still has team/entitlement hazards |
| | More UI, more docs, more bugs before MVP |

**Rank: #2 — shape of v1 without project pin:**  
Account default **is** A; keep **header/query as request override**; skip project pin until product demands it. That is a **thin hybrid**, not full D.

### Ranking for OOO workflows

1. **A (account-global)** — primary rule  
2. **Thin D** — A + request override + local mirrors (implementation detail of A)  
3. **C** — later maybe as soft recommend  
4. **B** — anti-pattern for “same account”

---

## 3. Recommended primary rule (opinionated)

### Rule

> **One active host model per Esi user account.**  
> Web, Desk, Rhino, and future CAD plugins all **read and write that preference**.  
> Local cookie / `~/.esi/host-model.json` / optional localStorage are **mirrors**, never competing sources of truth across machines.  
> `x-ooo-host-model` is a **request override** for the call in flight (and for capability-correct CAD traffic), not a second durable preference.

### Why this is best

1. **Product truth:** Host model answers “what am I working *as*?” — personal, continuous, surface-agnostic.  
2. **Workflow:** The same person moves Rhino → Desk commit → web chronicle without re-picking Echo vs ORWD.  
3. **Teams stay sane:** Vaults stay shared; tools stay personal (see §4).  
4. **Fits the stack:** Entitlements already per account; prefs table already account-scoped; Core is not a preference DB.  
5. **Avoids fake attribution:** Surfaces are not separate “product identities”; actors and (later) stamped lens metadata are.

### Resolution order (authoritative)

```
active =
  1. Request override: header x-ooo-host-model OR ?host_model=
  2. Account preference: user_preferences.preferences.ooo_host_model_id
  3. Cookie mirror: esi_ooo_host_model_id
  4. Default entitled: pickDefaultHostModelId (prefer echo_orwd → all → echo → first entitled)
```

If preferred id exists but is **not entitled**, fall through to default entitled (never “run” a locked model).

**Critical sync rule:** Account **pull** (`GET /api/ooo/session` or `GET /api/ooo/host-model` for sync) **must omit** `x-ooo-host-model`. If the client always sends its local header, the server will echo local and **never** learn another surface’s PUT.

Operational APIs (suggest, brief, land-adjacent Esi calls) **should send** the header matching the client’s current active id so gates match the UI.

---

## 4. Team / same project — shared vs independent

### Scenario

Two teammates on vault V. User A prefers `echo_orwd`. User B prefers `echo` only.

### If preference were **shared** (project-forced or shared seat switcher)

| Breaks |
|--------|
| B loses ORWD UI mid-session when A switches to Echo-only |
| Entitlement inequality → one user permanently blocked from “the project model” |
| Undo ambiguity — whose last click is truth? |
| Support: “the vault flipped my CAD” |

### If preference is **independent** (recommended)

| Works |
|-------|
| A suggests with ORWD; B lands with Echo only — both write into same vault history |
| Entitlements apply to each account |
| No need for project_settings host-model column |

| Soft costs (acceptable) |
|-------------------------|
| Chronicle events differ in **which tools were available** to the writer — fine if actor is clear |
| Studio may *want* a house style later → optional **recommended** model (hint), not mute switcher |

### Recommendation

**Independent per account on shared vaults.** Shared seats (billing quantity) do **not** imply a shared host-model switcher. Caps for All/Trio remain on **entitled account/subscription**, not on vault.

---

## 5. Attribution — three meanings (keep separate)

People say “attribution” for different things. Host-model switch must only affect the right ones.

### (a) Who made the chronicle / land event (actor)

| Today | Switch should change it? |
|-------|--------------------------|
| Core `provenance.actor` (often OS username); Esi `actor_user_id` / `actor_label` | **No** — still the signed-in person / connector identity |

Landing records stay **user-attributed**, not “ORWD-attributed” as the actor.

### (b) Which product lens tagged the event (product stamp)

| Today | Switch should change it? |
|-------|--------------------------|
| **Not stamped.** Vault history / Core records / `ooo_events` do **not** store `host_model_id`. Session `vault_anchor_schema.host_model_id` is a schema **hint**; vault anchors write `engine_profile_id`, not host model. `ooo_version` on states is the **memory tier**, not host model. | **Should change metadata when we choose to stamp — Phase “stamp” after sync** |

**Recommendation:**

- **v1 sync:** Do **not** block ship on vault schema. Preference sync first.  
- **v1.1 observability:** Stamp `host_model_id` (and maybe capability subset) on **analytics** events and optionally on ORWD suggest/brief request logs.  
- **v2 product (optional):** Non-lineage stamp on chronicle/land payloads (`host_model_id` at capture time) so History can show “written while Echo+ORWD.” This is **evidence of the lens used**, not a second preference store. **Never** make Core the preference SoT.

Capture-time stamp ≠ live preference: opening old records does **not** force-switch the user’s active model.

### (c) Seat / licensing attribution

| Today | Switch should change it? |
|-------|--------------------------|
| Stripe / `user_subscriptions` / module entitlements gate access | **No** — switching model cannot mint seats or bypass SKUs |

Locked models remain locked regardless of vault membership. All/Trio `usage_limit` is catalog metadata until a meter exists; when metered, meter **the account** that called the API.

---

## 6. Unavailable models (`entitled: false`)

| Rule | Detail |
|------|--------|
| Catalog | Always show all 31 combos |
| UX | Locked label; not selectable; no fake “empty catalog” when locked rows exist |
| PUT | `403 model_not_entitled` |
| Active capabilities | Always from resolved **entitled** model |
| Stale DB pref pointing at locked id | Ignore; resolve to default entitled; optionally heal by rewriting pref on next successful PUT |
| Shipping reality | Mist/Inum can ship locked for months; sync behavior must still work among Echo/ORWD entitlements |

---

## 7. Consistency when the switch happens

### Expected propagation

| Surface | On local select | When catching up |
|---------|-----------------|------------------|
| Web | PUT → cookie + UI caps refresh | Reload models hub / next session fetch (no header) |
| Desk | PUT + `host-model.json` + UI | Boot, focus, ~45–60s poll, reopen models panel |
| Rhino | PUT + `host-model.json` + feature gates | Connect; History refresh (throttled); later optional timer |
| Future CAD | Same contract | Connect + panel refresh + optional poll |

### Lag bounds (v1.1, no websocket)

| Bound | Target |
|-------|--------|
| Same browser cross-tab | **Immediate** via BroadcastChannel + `storage` |
| Same machine Desk→Rhino | **Sub-second** via `host-model.json` FileSystemWatcher (debounced) |
| Active surface (focus/visibility) | Re-fetch on focus / visible |
| Background soft poll | Web **30s** while visible; Desk **15s** with models panel open, else **45s**; Rhino soft account poll **30s** |
| True push (Supabase Realtime / SSE) | **Still deferred** — not required for day-to-day use |

### Offline CAD

1. Read last `host-model.json` (and last session cache if any).  
2. Gate features locally; degrade gracefully.  
3. On reconnect: `GET` session without header → apply account pref if newer/different; then allow PUT.  
4. If offline select happened: PUT when online (last write wins vs other surfaces — document this).

---

## Shipped gaps (post-a780d4b4)

| Gap | Status |
|-----|--------|
| ~60s lag / no event drive | **Closed** — BroadcastChannel, storage, focus/visibility, adaptive poll |
| Analytics / chronicle stamps | **Closed** — jsonb + dedicated `ooo_events.host_model_id` |
| Rhino live UI without History refresh | **Closed** — file watch + soft poll |
| Supabase Realtime / SSE push | **Closed** — Web Realtime on `user_preferences`; Desk SSE `/api/ooo/host-model/stream` (reconnect loop) + light GET fallback |
| Dedicated DB column | **Closed** — migration `20260714180000_ooo_host_model_realtime_and_events_column.sql` |

**Remaining risk:** production must apply the migration before Realtime filters and the column work; Desk SSE may drop on Vercel timeouts and reconnect (~3s). Rhino still uses file-watch + soft poll (no Direct Realtime client).
---

## 8. OOO Core — setups vs preference

| Layer | Source of truth for… |
|-------|----------------------|
| Active host model | **Esi** `user_preferences` (+ mirrors) |
| Product availability | **Esi** entitlements / SKU env |
| Machine auth to Core | Local setups + Esi-minted `core_token` |
| Geometry / chronicle content | **Core** records |
| Engine profile pin | Vault anchor / project-local profile — separate |

**Core must NOT become SoT for host model** unless we invent a cross-host preference plane in Core with auth sync — unjustified while Esi already owns identity and prefs.

Connect path stays: Esi session → endpoint + `core_token` → Core APIs. Host model only influences **which Esi product APIs / client features** fire alongside Core.

---

## 9. Decision table (approve / reject)

**Approved for v1 (2026-07-14).** All D1–D15 are YES.

| ID | Rule | Approve? |
|----|------|----------|
| D1 | Active host model is **account-global** for the signed-in user | [x] YES |
| D2 | Web + Desk + Rhino (+ future CAD) all sync that preference | [x] YES |
| D3 | Teammates on one vault keep **independent** preferences | [x] YES |
| D4 | **No** project/vault forced host model in v1 | [x] YES |
| D5 | Resolution: **header → account pref → cookie → default entitled** | [x] YES |
| D6 | Persist in existing **`user_preferences.preferences.ooo_host_model_id`** | [x] YES |
| D7 | Cookie + `~/.esi/host-model.json` are **mirrors only** | [x] YES |
| D8 | Sync pulls **omit** host-model header; operational calls **send** it | [x] YES |
| D9 | Locked models **visible**, not selectable; PUT **403** | [x] YES |
| D10 | Actor attribution **unchanged** by switch | [x] YES |
| D11 | **Do not** stamp `host_model_id` into Core vault SoT in v1; optional analytics stamp later | [x] YES |
| D12 | Engine profile and `ooo_version` (memory tier) stay **orthogonal** | [x] YES |
| D13 | Core is **not** preference SoT | [x] YES |
| D14 | Seats/billing ≠ shared switcher | [x] YES |
| D15 | Poll/focus ≤ ~60s lag OK; no websocket required in v1 | [x] YES |

**Approver notes**

```
Name: user (chat approval)
Date: 2026-07-14
Deviations from above: none
```

---

## 10. Current carriers (repo reality)

| Carrier | Role | Cross-machine? |
|---------|------|----------------|
| Cookie `esi_ooo_host_model_id` | Browser mirror | No |
| Header `x-ooo-host-model` | Per-request override | N/A |
| `~/.esi/host-model.json` | Desk↔CAD same PC mirror | No |
| `PUT /api/ooo/host-model` | Select endpoint — writes account pref + cookie | Yes (via DB) |
| Session `active_host_model_id` | Resolved active lens | Follows resolution chain |
| `user_preferences` jsonb | **Durable account store (`ooo_host_model_id`)** | Yes |
| `project_settings` | Unrelated (`models_mode` ≠ OOO) | — |

---

## 11. Sync sequences (target after approval)

### Select on any surface

1. Validate entitled.  
2. Update UI + mirrors.  
3. `PUT /api/ooo/host-model` → write `ooo_host_model_id` + set cookie.  
4. Refresh capabilities from response.

### Propagate

1. Other clients `GET` session/host-model **without** override header.  
2. If `active_host_model_id` ≠ local → update UI + mirrors.  
3. Continue sending header on subsequent product API calls from active id.

---

## 12. Phased work (only after D1–D15 approved)

| Phase | Work |
|-------|------|
| **0–4** | Account sync, lag, stamps, Rhino live — **done** |
| **5** | Realtime + `ooo_events.host_model_id` column — **done** (apply prod migration) |

---

## 13. Explicit non-goals (v1)

- Per-surface durable separate preferences as product default  
- Project/vault **forced** host model  
- Org-admin override UI  
- Core-hosted preference store  
- WebSocket / Realtime push for preference  
- New DB table  
- Using `ooo_version` or engine profile as host-model stand-in  
- Inventing full Mist/Inum product behavior beyond locks  
- Commit / push / promote tied to planning  

---

## 14. Short glossary

| Term | Meaning |
|------|---------|
| Host model | Product combo lens (Echo/ORWD/Mist/Inum/…) |
| Entitlement | Whether that combo may be selected |
| Setup | Machine credentials/pins to Esi/Core |
| Engine profile | Chronicle bundle pin (orthogonal) |
| `ooo_version` (states) | Memory tier field (orthogonal) |
| Account pref | Durable personal active host model |
| Mirror | Cookie / local file cache of account pref |
| Override | Per-request header/query |
