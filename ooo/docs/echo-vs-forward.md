# Echo vs ORWD

Two time models on **one vault**, **one subscription**. ORWD **includes Echo**.

| | **Echo** | **ORWD** |
|--|----------|----------|
| **Job** | Remember — backward travel | Complete — forward travel + grounded suggestions |
| **Time** | Past + present | Present → future (informed by Echo history) |
| **Bundle** | `OOO-ECHO-r1` | `OOO-ORWD-r0` |
| **Pair** | `OOO-ECHO-r1` + `OOO-ORWD-r0` = design time machine |

## What Echo must provide for ORWD

ORWD suggestions read **Echo chronicle** on the same vault:

| Echo capability | ORWD uses it for |
|-----------------|------------------|
| History rows with labels | Pattern matching (2D–2E) |
| `record_id` per moment | Evidence on every suggestion |
| Land + merge (1B–1F) | Same human gate on explore branches |
| Chronicle sync to Esi | `/api/projects/{id}/orwd/suggest` (+ CAD fields, `?tool=`) |
| Branch metadata (`timeline_id`, `branch_kind`) | Explore vs main in suggest + web spindle |
| `change_summary` + host tool on events | v1 change-summary pattern model |

## Setup (Rhino)

| Step | Installer | Enables |
|------|-----------|---------|
| 1 | `EchoSetup-v*.cmd` | Plugin + `~/.esi/config.json` + `OOO_MVP1B=1` |
| 2 | `ORWDSetup-v*.cmd` | `~/.esi/orwd-setup.json` + `OOO_FORWARD=1` (also ensures Echo Land) |

ORWD Setup **requires Echo Setup first** but **does not replace it** — Echo installs the plugin; ORWD refreshes it and enables forward explore.

## See also

- [orwd-cad-suggestions.md](orwd-cad-suggestions.md)
- [echo-host-contract.md](echo-host-contract.md)
- [forward-mvp-sub-stages.md](forward-mvp-sub-stages.md)
- [forward-2a-rhino-session.md](forward-2a-rhino-session.md)
- [../new/esi/docs/ooo-orwd-setup-model.md](../new/esi/docs/ooo-orwd-setup-model.md)
