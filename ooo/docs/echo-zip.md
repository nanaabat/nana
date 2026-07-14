# Echo Zip / rejoin (pull-request analogue)

Zip proposes rejoining a **fork child** vault into its **parent**. Same-vault branch fold is **Marriage** (`OooMergeBranch` / History panel Zip+Merge ↑).

## Layers

| Layer | Role |
|---|---|
| OOO Core | `GET/POST /v1/projects/{id}/zips`, `PATCH …/zips/{zip_id}` store `zips.json` (`marriage` \| `cross_vault`) |
| ESI | `esi_zip_requests` + `/api/projects/[id]/zips` |
| Time Machine | Zip button on forked vaults; Zip inbox Accept/Decline on parent |
| Rhino | Zip button = Marriage (same vault timeline fold) |

## Flow

1. Fork vault (already shipped).
2. Child Time Machine → **Zip** → propose.
3. Parent Time Machine → Zip inbox → **Accept** / **Decline**.
4. Accept writes a parent tip state (`lineage_type: rejoins_from`) and marks Core zip accepted when vaults are linked.

Apply migration: `new/esi/supabase/migrations/20260721140000_esi_zip_requests.sql`

Geometry marriage across vaults still uses Rhino Marriage after connect; v1 Zip is the review + chronicle handshake.
