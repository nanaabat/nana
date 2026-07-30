# ORWD Setup model

ORWD has a **separate setup** from Echo — same subscription, different installer and config.

Echo is **recommended** (warm memory), **not required** to run ORWD Setup.

## Two setups, one subscription

| | Echo Setup | ORWD Setup |
|--|------------|------------|
| **Installer** | `EchoSetup-v*.cmd` | `ORWDSetup-v*.cmd` |
| **Enables** | Backward travel (`OOO-ECHO-r1`) | ORWD explore (`OOO-ORWD-r0`) |
| **Config** | `~/.esi/config.json` | `~/.esi/orwd-setup.json` |
| **Env** | `OOO_MVP1B=1` | `OOO_FORWARD=1` |
| **Prerequisite** | Esi sign-in | **Echo Setup complete** |
| **API** | `/api/rhino/setup` | `/api/rhino/orwd/setup` |

Legacy `/api/rhino/forward/setup` rewrites to the ORWD route.

## Setup model id

- **`orwd-setup-r0`** — product identity for ORWD Setup (not the OOO bundle revision)
- OOO bundle: **`OOO-ORWD-r0`**

## Code

| Item | Path |
|------|------|
| Setup model | `lib/ooo/orwd-setup-model.ts` |
| Version | `lib/rhino/orwd-setup-version.ts` |
| Install script | `lib/rhino/orwd-install-script.ts` |
| UI | `components/rhino/OrwdConnectWizard.tsx` (Step 2 on `/echo`) |
| Rhino gate | `OooRhinoFeature.ForwardEnabled` reads `orwd-setup.json` or `OOO_FORWARD=1` |

## User flow

1. **Step 1** — Echo Setup → Echo in Rhino → `OooConnect`
2. **Step 2** — ORWD Setup → `New explore` / `Return to main` in History panel

## See also

- [`ooo-orwd-model-versioning.md`](ooo-orwd-model-versioning.md)
- [`../../../ooo/docs/forward-mvp-sub-stages.md`](../../../ooo/docs/forward-mvp-sub-stages.md)
