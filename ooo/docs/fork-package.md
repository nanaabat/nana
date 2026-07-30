# ForkPackage (never hollow)

**Status:** Phase A contract (ADR-016).  
**Related:** [echo-sheet-model](echo-sheet-model.md) · [echo-host-contract](echo-host-contract.md) · [ADR-016](decisions/016-echo-sheet-knife-seal-compare.md)

Fork always creates a **new vault**. Success means the child can **Open Exact** on the matching CAD host: tip geometry + Landable history. Metadata-only forks are forbidden.

---

## Invariant

> If tip geometry for `host_tool` cannot be packaged, **Fork fails**. Never create an empty child vault and call it done.

Applies equally to Esi web, Desktop, and CAD connectors.

---

## Package shape

| Field | Required | Notes |
|-------|----------|--------|
| `schema_version` | yes | `1` |
| `host_tool` | yes | ToolRef (`rhino`, `illustrator`, …) from echo-host-contract |
| `parent_vault_id` | yes | Source `project_id` / vault |
| `child_vault_id` | yes | New vault after create |
| `tip_record_id` | yes | OOO record at fork cut |
| `tip_artifact` | yes | Host-native tip (see below) |
| `history_slice` | yes | Enough records to Land tip (and preferred backstory) |
| `geometry_pool_slice` | yes | Blobs referenced by the slice |
| `vault_anchor` | yes | Auto-bind payload for Open Exact |
| `license_snapshot` | foreign only | Text + key accepted at fork time |
| `credit` | foreign only | `{ based_on, continued_by, license_url }` |
| `accepted_at` | foreign only | ISO time of license accept |

### Tip artifact by host

| `host_tool` | Tip artifact |
|-------------|--------------|
| `rhino` | `.3dm` bytes (or content-addressed blob id) at tip Land, plus pool refs |
| `illustrator` | native file / package for that tip |
| other CAD | host-native; never “Esi moments only” |

Esi chronicle copy (states / events / moments) is **necessary but not sufficient**. Open Exact requires the tip artifact for that `host_tool`.

---

## Open Exact

After Fork succeeds, any surface (Esi download, Desktop, Rhino) must be able to:

1. Open / write the tip artifact in the matching host.
2. Bind the child vault (anchor / identity).
3. Land History at `tip_record_id`.

If step 1 is impossible, the Fork API must have already failed.

---

## Foreign Fork (license + credit)

When the forker is not the vault owner (or policy marks the vault foreign):

1. Vault must declare a fork license (preset or custom).
2. One Accept gate before package create.
3. Child project page and posts show: **Based on** parent · **Continued by** you · license link.
4. `license_snapshot` is frozen on the package (parent edits later do not rewrite history).

Own-vault Fork: no license gate; credit optional.

---

## Surfaces

| Surface | Today | Phase A target |
|---------|-------|----------------|
| Esi `POST /api/projects/{id}/fork` | Gate + memory copy + ForkPackage when tip CAD present; foreign license accept; optional `child_vault_id` | Same |
| Rhino History **Fork** | `/fork/gate` + license accept; clone Core tip + pool; `host_package`; Open Exact Land tip | Same |
| Desktop | `/fork/gate` + license; fork at HEAD; Open Exact writes tip to linked folder or `Downloads/ESI Forks` and shell-opens | Same (pool clone stays Rhino/Core) |

---

## Failure modes (product copy)

| Cause | User-facing |
|-------|-------------|
| No tip geometry for host | “Fork needs the tip in {host}. Land / save tip first.” |
| License not accepted | “Accept the vault license to fork.” |
| Core / pool slice incomplete | “History package incomplete. Retry or reconnect.” |

Never: create child project with zero Landable tip and redirect to an empty Studio.
