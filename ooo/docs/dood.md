# Dood (CAD adapter)

**Status:** product naming + Esi install path (v0)

Dood is what you install in Rhino, Revit, and Illustrator. It is not Esi, Desk, OOO, or Echo.

| Surface | Name | What it is |
|---|---|---|
| Website | **Esi** | Account, projects, model pages, Admin |
| Desktop | **Desk** | Companion app on the PC |
| CAD adapter | **Dood** | One binary per host. History, Connect, Land, model switcher |
| Engine | **OOO** | Core, protocol, vault. Invisible in CAD |
| Models | **Echo, ORWD, Mist, Inum, Trace** | Products that appear **inside Dood** when entitled |

## Install

Install **Dood** once (Esi download still hits `GET /api/ooo/setup`). Do not install Echo, then ORWD, then Mist.

After first sign-in, the **parking permit** (AWS device lease, Law 8) is the PC session. Models inherit it. Re-run Dood only to update the adapter binary, not to log in again.

## What shows up

```
effective_models = entitled_products ∩ feature_rings
```

If Dood is on the machine (`~/.esi/config.json` or `dood-setup.json` / `ooo-setup.json`), CAD reports every model SKU it can host. Esi session then filters by entitlement and rings. A newly entitled model appears in the Dood switcher after session refresh. No second Setup.

Legacy per-product flags (`OOO_MIST`, `mist-setup.json`, …) remain for machines that never wrote a Dood/OOO stamp and have no `config.json`.

## Do not

- Call Dood **Esi for Rhino** (Esi is the website)
- Call Dood **Echo** (Echo is a model)
- Call Dood **OOO** in user copy (OOO is the engine)
- Ship Echo Setup / Mist Setup / ORWD Setup as the primary CTA

Internal code, `.rhp` names, and `/api/ooo/*` stay OOO. User-facing CAD install is Dood.

## Ops To-do (Admin)

Create three host rows (esi-test / p4x2q8 / tryesi) after this lands on staging:

```json
{
  "action": "create",
  "title": "Dood: one CAD install, models appear when entitled",
  "category": "mvp_today",
  "stage_trio": true,
  "notes": "Install Dood from /models/ooo. Confirm Echo/Mist/ORWD pages download the same adapter. After entitle, model shows in Dood switcher without a second Setup. Parking permit survives idle.",
  "source": "agent"
}
```

## Remaining (plugin / Desk)

Done in this pass: Desk OS secrets overwrite stale cache; Setup prefers parking permit over baked JWT; user copy says Dood.

Still later: Ops To-do trio after staging (Admin session).
