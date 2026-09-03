# Dood Setup architecture

**Status:** Dood is the CAD adapter (v2 naming). Solo Echo / Mist / Orwrd Setup CTAs are legacy.  
**Related:** [dood.md](dood.md) · [ooo-modular-products.md](ooo-modular-products.md) · [ooo-host-models.md](ooo-host-models.md)

## Goal

- One CAD install: **Dood** (Rhino, Revit, Illustrator).
- **Models** (Echo, ORWD, Mist, Inum, Trace) appear in Dood when the account is entitled and the ring is open.
- Parking permit (device lease) is the PC session. Models do not get their own login.
- Every models page: **Dood for all CAD apps** + per-CAD Dood. Rhino is a host, not a product.

Never call the CAD install a plugin. Never say **Esi for Rhino**. Esi is the website. Desk is the desktop app. Dood is the adapter. OOO is the engine.

## Runtime mask

When Dood is present on the PC:

```
effective_products = entitled_products ∩ feature_rings
host_models = combos(effective_products)
```

CAD sends `x-ooo-local-products` as every SKU the binary can host (`echo,orwd,mist,inum,trace`) or the shorthand `dood`.

Legacy machines (no `config.json`, no `ooo-setup.json` / `dood-setup.json`):

```
effective_products = entitled_products ∩ locally_enabled_products
```

| Download (user) | What it does |
|-----------------|--------------|
| **Dood** (`GET /api/ooo/setup`) | Adapter + parking permit bootstrap + entitled model flags |
| Echo / Mist / Orwrd Setup routes | Legacy `.cmd` only. Not the Esi primary CTA |

## Three layers

### A. CAD host (machine) = Dood

- One Dood binary per host (shared across models). Internal package remains `Ooo.Rhino.rhp`.
- Auth: `~/.esi/config.json` + device lease. Owned by Dood / Connect, not by a model.
- Primary route: `/api/ooo/setup`. Host zips: `/api/rhino|revit|illustrator/download`.

### B. Product enablement

Dood stamp: `dood-setup.json` plus existing `ooo-setup.json`.

Per-model env files still get written for entitled SKUs so older builds keep working. New Dood builds do not require those files to **show** a model.

### C. Account lens (server)

- Entitlements + rings gate what may be selected.
- Active host model: `user_preferences.preferences.ooo_host_model_id`.
- Session intersects entitled ∩ local. Web omits the local header (full entitled set).
- Core stays one deploy; host model is not in `core_token`.

## API

| Route | Purpose |
|-------|---------|
| `GET /api/ooo/setup?download=auto` | Dood `.cmd` (CAD + entitled products) |
| `GET /api/ooo/setup/version` | Public version |
| `GET /api/ooo/session` | `x-ooo-local-products`; `host_models` |
| `POST /api/echo/device-lease` | Parking permit (first link) |
| `GET /api/rhino/setup` etc. | Legacy Echo / Mist / Orwrd Setup |

Installer payload embeds `setup_kind` + server-computed `enable_products` (client cannot expand).

## Security

1. Setup downloads require session + beta/staff gate.
2. `enable_products` computed server-side at download time.
3. Tokens and lease only under `~/.esi/`; never in analytics.
4. Local flags never bypass entitlement / mist ring / vault ACL.
5. No mesh bytes in setup or switcher events.

## UI

| Tab | Path | Primary CTA |
|-----|------|-------------|
| Dood / all models | `/models/ooo` | Download Dood |
| Echo | `/echo` | Dood (Echo is the model copy) |
| Mist | `/models/mist` | Dood |
| Orwrd | `/models/orwrd` | Dood |
| Inum | `/models/inum` | Dood (model appears when entitled) |

Each page: Dood for all CAD apps + per-CAD tabs.
