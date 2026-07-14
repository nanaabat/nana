# OOO Setup architecture

**Status:** implemented (v1)  
**Related:** [ooo-modular-products.md](ooo-modular-products.md) · [ooo-host-models.md](ooo-host-models.md) · [ooo-host-model-sync-plan.md](ooo-host-model-sync-plan.md)

## Goal

- Each model works alone (Echo / Mist / Orwrd / Inum Setup enables only that product on the PC).
- Pairs / trios / All work when those products are **installed and entitled**. Switch inside CAD / Studio.
- **OOO Setup** enables all products the account is entitled to in one download, then switch.
- Every models page: **Install for all CAD apps** + **per-CAD** (Rhino, Revit, Illustrator). Rhino is one host, not the product.

Never call the CAD install a "plugin". Say **Esi for Rhino** / **Esi for Revit** / **Esi for Illustrator**.

## Runtime mask

```
effective_products = entitled_products ∩ locally_enabled_products
host_models = combos(effective_products)
```

| Download | Local enable | Switcher |
|----------|--------------|----------|
| Echo Setup | echo | `echo` |
| Mist Setup | mist | `mist` |
| Orwrd Setup | orwd | `orwd` |
| Echo then Mist | echo + mist | `echo`, `mist`, `echo_mist` |
| OOO Setup | all entitled | full entitled combo set |

Missing local Mist + entitled Mist combo → Mist stays off until Mist or OOO Setup runs.

## Three layers

### A. CAD host (machine)

- One Esi-for-CAD binary per host (shared across models).
- Auth: `~/.esi/config.json` (app URL, tokens, `ooo_endpoint`). Owned by OOO/CAD connect, not Echo.
- Routes: `/api/rhino|revit|illustrator/setup`, `/api/echo/setup`, `/api/ooo/setup`.

### B. Product enablement (machine)

| Flag / file | Product |
|-------------|---------|
| `OOO_MVP1B=1` | Echo |
| `mist-setup.json` + `OOO_MIST=1` | Mist |
| `orwd-setup.json` + `OOO_FORWARD=1` | Orwrd |
| `inum-setup.json` + `OOO_INUM=1` | Inum |
| `ooo-setup.json` | Optional stamp of last OOO Setup run |

Solo setups never clear other products. Mist/Orwrd do not require Echo.

### C. Account lens (server)

- Entitlements gate what may be enabled.
- Active host model: `user_preferences.preferences.ooo_host_model_id`.
- Session intersects entitled ∩ local (header `x-ooo-local-products`).
- Core stays one deploy; host model is not in `core_token`.

## API

| Route | Purpose |
|-------|---------|
| `GET /api/ooo/setup?download=auto` | OOO Setup `.cmd` (CAD + all entitled products) |
| `GET /api/ooo/setup/version` | Public version |
| `GET /api/rhino/setup` | Echo Setup (Echo only) |
| `GET /api/rhino/mist/setup` | Mist Setup (Mist only) |
| `GET /api/rhino/orwd/setup` | Orwrd Setup (Orwrd only) |
| `GET /api/ooo/session` | Accepts `x-ooo-local-products`; builds filtered `host_models` |
| `GET/PUT /api/ooo/host-model` | Reject combos outside effective set |

Installer payload embeds `setup_kind` + server-computed `enable_products` (client cannot expand).

## Security

1. Setup downloads require session + beta/staff gate.
2. `enable_products` computed server-side at download time.
3. Tokens only under `~/.esi/`; never in analytics.
4. Local flags unlock UI only; APIs still require entitlement / mist ring / vault ACL.
5. Manual `OOO_MIST=1` cannot bypass server mist mutate gates.
6. No mesh bytes in setup or switcher events.

## UI

| Tab | Path | Primary CTA |
|-----|------|-------------|
| OOO | `/models/ooo` | Download OOO Setup |
| Echo | `/echo` | Echo Setup |
| Mist | `/models/mist` | Mist Setup alone |
| Orwrd | `/models/orwrd` | Orwrd Setup alone |
| Inum | `/models/inum` | Same pattern when ready |

Each page: Install for all CAD apps + per-CAD tabs.
