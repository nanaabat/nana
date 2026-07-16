# OOO host models - Echo / ORWD / Mist / Inum / Trace + combos

OOO models switcher: search, versioned labels, Solo / Pair / Trio / Quartet / All.

**Account sync across Web / Desk / Rhino:** **implemented (v1)** — architecture in [ooo-host-model-sync-plan.md](ooo-host-model-sync-plan.md). Account-global preference in `user_preferences.preferences.ooo_host_model_id`.

## Two version tracks

| Track | Example | When to bump |
|-------|---------|----------------|
| **OOO protocol / Core** | `1.0.0-mvp`, `OOO-ECHO-r1` | Engine wire, geometry, deploy pin |
| **Product model** | `Echo 1.5`, `ORWD 0.1`, `Trace 0.1` | Better training / product behavior |

Bump `PRODUCT_MODEL_VERSIONS` in `new/esi/lib/ooo/product-model-versions.ts` when a better Echo/ORWD/Mist/Inum/Trace model ships. Combos recompute labels automatically (`Echo 1.5 + Trace 0.1`).

**Corpus:** never train on Core mesh/pool blobs - chronicle + descriptors + outcomes only.

## Combinations (31)

All non-empty subsets of `{echo, orwd, mist, inum, trace}`:

- 5 Solo
- 10 Pair
- 10 Trio
- 5 Quartet
- 1 All (`id: all`, usage caps)

Locked / not-yet-entitled models still appear in every picker (web, Desk, Rhino) as **Locked** and are not selectable. Switching only among entitled models. Capabilities always come from the **active entitled** model. `PUT` to an unavailable model returns **403**.

## Preference resolution (account sync)

Active host model for a request:

1. **Request override** — `x-ooo-host-model` header or `?host_model=`
2. **Server user preference** — `user_preferences.preferences.ooo_host_model_id` (signed-in account)
3. **Cookie** — `esi_ooo_host_model_id` (browser mirror)
4. **Default entitled** — `pickDefaultHostModelId` (prefer Echo+ORWD → All → Echo → first entitled)

`PUT /api/ooo/host-model` writes the **account** preference and sets the cookie. Web / Desk / Rhino all call that PUT on select.

Local CAD mirror: `~/.esi/host-model.json` (Desk + Rhino on the same machine). Clients re-fetch session **without** the host-model header on boot / focus / ~45s interval (Desk) or Connect + History refresh (Rhino) so account changes propagate across machines and surfaces.

Operational API calls (suggest, brief, …) still send `x-ooo-host-model` from the client's active id so capability gates match the live UI.

## Team / workspace rules

- Preference is **per user account**, not per project or vault. Teammates on the same vault can run different host models independently.
- There is **no** project/workspace override today. Do not invent one unless product explicitly adds it.
- Caps / usage for All / Trio remain per entitled account / subscription (shared seats follow billing entitlements, not a shared switcher preference).
- Org admins may later force which products are available via entitlements / env (`ESI_OOO_PRODUCT_SKUS`). That controls **what can be selected**, not a workspace-forced active model. Switching preference stays personal unless product says otherwise.

## Surfaces

| Surface | How |
|---------|-----|
| Web Studio | Time Machine **/** OOO models tabs |
| Web `/models` | OOO models card |
| Esi Desk | Models picker + Settings · Models (account sync + local file) |
| Rhino History | **OOO model** dropdown (after Connect; refresh re-applies account) |
| Rhino command | `OooSelectHostModel` |
| Session | `GET /api/ooo/session` → `host_models`, `active_host_model_id`, `versions` |
| Direct | `GET` / `PUT /api/ooo/host-model` |

## Setup vs switcher

- **Setup** (Echo / Mist / Orwrd / Trace / OOO) writes local product enablement on this PC.
- **Switcher** picks the active combo among `entitled ∩ locally_enabled`.
- See [ooo-setup-architecture.md](ooo-setup-architecture.md).

CAD clients send `x-ooo-local-products: echo,mist` on session fetch so the switcher hides models that are not installed locally.

## ORWD / Mist / Trace vs Echo setup

Echo is **recommended** for warm chronicle memory, not required for Orwrd, Mist, or Trace. Solo Orwrd = cold-start suggest. Solo Mist = canvas collab without History/Land until Echo is added. **Solo Trace** = the Trace pad alone (flip / dim / carry); Moments and Seals as Looking sources need pairing with Echo. Trace chrome and dim ghosts stay off until the active host model is Solo Trace or an explicit Trace combo.
