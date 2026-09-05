# Dood for Illustrator

Dood is the CAD adapter. OOO is the engine. Echo is the model inside Dood.

**Panel:** Window - Extensions - Dood (CEP, Illustrator 27+)  
**Install:** Esi `/dood` (same parking permit as Rhino)  
**Source:** `ooo/connectors/ooo-for-adobe/illustrator-cep/`

## Same chrome as Rhino

Default panel is **Dood + Seals + Seal + Land**. Extra actions sit under Tools (Connect, Refresh, Retry sync).

| Verb | Behavior |
|------|----------|
| Connect | Binds this `.ai` sheet to a vault |
| Seal | Names the Working tip. Never Lands. Drawing stays put. |
| Click Seal | Opens the moments that led to it, then preview |
| Land | `pull-configuration` + path restore. Sole canvas write. |
| Latest | Lands the tip and returns to Seals |

## Capture and Land

- Native ref: `illustrator:{uuid}`
- Capture: document poll (create / move / reshape / delete)
- Path shapes persist in a local geometry snapshot per record
- Land applies pose from Core and path points from the snapshot

## Docs

- [Adapter](../../../docs/adapters/illustrator.md)
- [Dood naming](../../../docs/dood.md)
- [Echo host contract](../../../docs/echo-host-contract.md)
