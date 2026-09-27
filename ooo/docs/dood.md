# Doud (CAD adapter)

**User-facing name:** **Doud** (spelled Doud, pronounced like *dude*).  
**Internal / legacy:** `dood`, `DoodSetup`, `/dood`, `dood-setup.json`, Rhino plug-in folder `Dood (guid)`.

**Status:** product naming + Esi install path (v0)

Doud is what you install in Rhino, Revit, and Illustrator. It is not Esi, Desk, OOO, or Echo.

| Surface | Name | What it is |
|---|---|---|
| Website | **Esi** | Account, projects, model pages, Admin |
| Desktop | **Desk** | Companion app on the PC |
| CAD adapter | **Doud** | One binary per host. History, Connect, Land, model switcher |
| Engine | **OOO** | Core, protocol, vault. Invisible in CAD |
| Models | **Echo, ORWD, Mist, Inum, Trace** | Products that appear **inside Doud** when entitled |

## Install

Install **Doud** once (Esi download still hits `GET /api/ooo/setup`). Do not install Echo, then ORWD, then Mist.

After first sign-in, the **parking permit** (AWS device lease, Law 8) is the PC session. Models inherit it. Re-run Doud setup only to update the adapter binary, not to log in again.

## What shows up

```
effective_models = entitled_products ∩ feature_rings
```

If Doud is on the machine (`~/.esi/config.json` or `dood-setup.json` / `ooo-setup.json`), CAD reports every model SKU it can host. Esi session then filters by entitlement and rings. A newly entitled model appears in the Doud switcher after session refresh. No second Setup.

Legacy per-product flags (`OOO_MIST`, `mist-setup.json`, …) remain for machines that never wrote a Dood/OOO stamp and have no `config.json`.

## Do not

- Call Doud **Esi for Rhino** (Esi is the website)
- Call Doud **Echo** (Echo is a model)
- Call Doud **OOO** in user copy (OOO is the engine)
- Ship Echo Setup / Mist Setup / ORWD Setup as the primary CTA

Internal code, `.rhp` names, `/api/ooo/*`, and `/api/dood/*` stay OOO/dood. User-facing CAD install is **Doud**.

## Ops To-do (Admin)

Create three host rows (esi-test / p4x2q8 / tryesi) after this lands on staging:

```json
{
  "action": "create",
  "title": "Doud: one CAD install, models appear when entitled",
  "category": "mvp_today",
  "stage_trio": true,
  "notes": "Install Doud from /models/ooo. Confirm Echo/Mist/ORWD pages download the same adapter. After entitle, model shows in Doud switcher without a second Setup. Parking permit survives idle.",
  "source": "agent"
}
```

## Remaining (plugin / Desk)

Done in this pass: Desk OS secrets overwrite stale cache; Setup prefers parking permit over baked JWT; user copy says Doud.

Still later: Ops To-do trio after staging (Admin session).
