# Mist model

Mist is **Echo’s collaboration layer**. It is not a separate geometry store or product silo.

Related: [ADR-013](decisions/013-mist-collaboration.md) · [ADR-014](decisions/014-mist-live-session.md) · [ADR-015](decisions/015-mist-canvas-linked-documents.md) · [mist-use-cases.md](mist-use-cases.md) · [mist-host-adapter.md](mist-host-adapter.md) · Esi [mist-beta-entitlements.md](../../new/esi/docs/mist-beta-entitlements.md)

---

## One sentence

**Vaults hold documents (shell + linked parts); people on different PCs share one canvas tip (hashes only); Echo chronicle stays the durable memory you Land and scrub; main advances refresh everyone’s tip.**

---

## Glossary

| Term | Meaning | Maps to today |
|------|---------|----------------|
| **Vault** | Team container (many documents) | OOO `project_id` / `vault_id` ↔ Esi project ([ADR-012](decisions/012-vault-binding-and-esi.md)) |
| **Document** | One vault member (shell or part). Product may say “trace”; eng docs say **document** | Vault anchor beside host file |
| **Shell** | Lightweight composition root that links parts | New ([ADR-015](decisions/015-mist-canvas-linked-documents.md)) |
| **Linked part** | Document authored separately, composed into the shell (Rhino Worksession idea, Mist-owned across PCs) | Composition link + own chronicle |
| **Branch** | Named timeline of durable records | OOO timeline (`tl_main` + forks) |
| **Main** | Canonical timeline (lead line) | `tl_main`; only owner or maintainer may promote |
| **Commit / Checkpoint** | Durable publish of tip → record(s) on a branch | Record append / SpatialBatch |
| **Canvas** | Ephemeral shared tip across PCs (product). Eng: live session | ADR-014 |
| **Editing / Following** | Product seats. Eng: mutator / observer (max 2 editors) | ADR-014 |
| **Pool** | Content-addressed geometry store; **only** place heavy bytes live | ADR-003 |

Do **not** use “trace” in engine docs for chronology. Prefer Document, Chronicle, Timeline, Record.

Do **not** teach a separate “Live product” in UX. Canvas sync is ambient while connected.

---

## Two truths (unchanged)

1. **Canvas tip**: soft state while connected. Ops carry transforms + **content hashes**, never mesh payloads. Rebuild from last checkpoint + ops or durable head.
2. **Branch head**: hard state in OOO Core. Append-only. Concurrent *commits* follow [ADR-006](decisions/006-concurrent-submit.md).

Canvas never replaces Chronicle. Checkpoint serializes tip into normal records.

---

## How you see a teammate’s work (pool-first)

| Intent | What happens | Geometry |
|--------|--------------|----------|
| Both on canvas | MistOps apply to viewports | `PoolGet` when realizing a hash |
| Open their **branch** | Land at **their tip** (up to date after their commits) | Pool refs in configuration |
| Scrub their **Echo** history | Land at older `record_id` on that timeline | Same pool, older hashes |
| Offline / reopen | Pull tip or history when online | Pool on demand |

Hosts may keep a **display cache** of what is on screen. That is not a second Mist store. You do not “save the mesh into Mist twice.”

Analytics: never ship mesh bytes (pilot rule).

---

## Roles (Mist v2 token)

| Role | Read vault | Write branch | Write `tl_main` | Set main | Canvas edit | Canvas follow |
|------|------------|--------------|-----------------|----------|-------------|---------------|
| owner | yes | yes | yes | yes | yes | yes |
| maintainer | yes | yes | yes | yes | yes | yes |
| contributor | yes | yes | no | no | yes | yes |
| reviewer | yes | no | no | no | no | yes |
| viewer | yes | no | no | no | no | yes |

---

## Access modes

| Mode | What happens |
|------|----------------|
| **Link local folder** | Bind existing files via vault anchors |
| **Download / pull vault** | Materialize docs + chronicle + anchors (cold start) |
| **Link part into shell** | Composition bind; part keeps its own chronicle; shell stays light |

Invite is **vault-scoped**. Canvas is **composition-scoped** (V1: shell document). Linked parts participate via namespaced nodes ([ADR-015](decisions/015-mist-canvas-linked-documents.md)).

---

## Main / lead on every machine

When owner/maintainer **promotes or marries onto main**:

1. Core tip on `tl_main` advances (durable).
2. Vault tip signal fans out (`head_record_id` only).
3. Connected hosts soft-refresh Land on main (and linked part tips as needed).
4. Offline hosts catch up on next connect; pool fills geometry when realizing.

---

## Beta product rule

- Paid beta: invite up to **5** collaborators per vault.
- Per composition canvas: at most **two** editors; others **follow**.
- Owner / maintainer alone decide what is `main`.

---

## Stack

```
Host (Rhino | Desk | …)
  └─ Mist Host Adapter
       ├─ Canvas client     (ephemeral tip, seats)
       ├─ Composition       (shell + linked parts)
       └─ OOO Connector     (records, Land, branch, pool get/put)
            └─ OOO Protocol → Core

Esi: accounts, invites, vault ACL, Chronicle UX, promote main, rings
```

---

## Phased delivery

| Phase | Delivers |
|-------|----------|
| 0 | Model + ADRs |
| 1 | Invite-5, v2 tokens, pull/link, branch tip visibility, promote main |
| 2 | Presence + tip patches |
| 3 | Shared canvas (2 editors) + checkpoint |
| 4 | Harden seats / revoke / marriage block |
| 5 | **ADR-015:** canvas-first UX, linked documents, pool-first teammate branch Land, main tip fan-out |

Live/canvas transport does **not** ship before Phase 1 ACL + pull/link.
