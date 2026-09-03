# Vault core model

Canonical contract for **Vault** across OOO, GOS, TEROS (TV), Echo, ESI, II.I, Line, and all future surfaces.

Machine-readable source: [`lib/vault/core-model.ts`](../lib/vault/core-model.ts)  
TEROS copy: [`lib/teros/vocabulary.ts`](../lib/teros/vocabulary.ts)  
OOO terms: [`lib/ooo/vocabulary.ts`](../lib/ooo/vocabulary.ts)

---

## What ESI is

**Esi is a digital time machine for things being built.**

It remembers how a project changes across tools, people, decisions, and time.

**Vault** is where that memory lives for one project.

---

## Engine stack

| Layer | Name | Role |
|-------|------|------|
| Memory | **OOO** | Remember and reconstruct what was built |
| Geometry | **GOS** | **Aba-built** Geometry OS: seals, source geometry, history. Borrows OOO; shaped like git so TV can unify both |
| Code | **Git** | **Existing** industry git (not invented here). Commits, repos, trees for code sheets |
| Versioning flow | **TEROS** (alias **TV**) | Unified collab on **existing git + GOS**: Paths, Current, Office Hours, Fold |
| Product | **ESI** | Visual time machine: Chronicle, Vault Hub, accounts |

TEROS = **T**(gi**T**) + **ER**(Op**ER**ating) + **OS**(G**OS**).

Designer UI uses Vault, Sheet, Seal, Chronicle, Office Hours, Fold, Line. Not OOO, GOS, TEROS, or Git.

### OOO host models (Core)

Echo · ORWD · Mist · Inum · Trace. One session, one `core_token`. Not social.

### Social surfaces (Esi)

**II.I** (feed, profile, Moments as posts) and **Line** (Vault / Crit / Direct Line). Not Core models. Not GOS/TV.

---

## Object model

```
VAULT
├── SHEETS
│     └── SEALS
├── THREADS [optional]
├── PATHS
├── CHRONICLE (visual time machine)
├── Office Hours / Checks / Crit / Fold / Pinup  (TEROS)
└── social: II.I + LINE (separate family)
```

**Vault → Sheet → Seal** is fundamental. Thread is optional.

| Object | Question |
|--------|----------|
| **Vault** | What thing are we remembering? |
| **Sheet** | What thing is evolving? |
| **Seal** | What was it at this moment? |
| **Moment** | What happened between Seals? (Echo; optional for Chronicle) |
| **Current** | What should the team use now? |
| **Path** | What alternate future was explored? |
| **Thread** | What line of work connects these Sheets? (optional; not Line) |
| **Chronicle** | Show me the project through time (visual) |

---

## Seal (immutable remembered state)

> **A Seal is an immutable remembered state of a Sheet.**

| Layer | Seal implementation |
|-------|---------------------|
| **GOS** | `gos_moments` (geometry manifest + content refs) |
| **Echo** | `OooSeal` tip moment + `ooo_echo_seals` row |
| **Git** | commit on code sheets (TEROS flow) |
| **Moment** | Not a Seal. Fine grain between Seals only. |

**Immutable:** seal id, sheet, timestamp, creator, geometry/commit refs, lineage.  
**Mutable metadata only:** Echo display name, note, pin status, dismiss (hide UI; do not erase state).  
**Never:** overwrite seal bytes, change which tip a Seal pointed at.

New work → new Seal. Fold → new Seal on main. History stays.

---

## Line vs Thread

| Family | Examples | Rule |
|--------|----------|------|
| **Line** (social, with II.I) | Vault Line, Crit Line, Direct Line | Messages carry Seal / OH / PinUp context |
| **Thread** (vault) | Cushioning thread across sheets | Optional many-to-many Sheets. **Not** Crit Line |

Rename in product copy: Thread Line → **Crit Line**. Never use "thread" in Line names.

---

## TEROS collab loop

```
Seal → Office Hours → Checks → Crit → Fold → Pinup
```

Crit uses **Crit Line**. Fold changes Current. Crit does not.

---

## Identity

| Field | Rule |
|-------|------|
| `vault_id` | Immutable canonical id (`ooo_vault_links`) |
| `projects.id` | Web internal UUID |
| Display name | Rename anytime |
| Linked folder | Optional. Not the Vault. |

---

## Invariants

See `VAULT_INVARIANTS` in [`lib/vault/core-model.ts`](../lib/vault/core-model.ts).

---

## Implementation status

| Item | Status |
|------|--------|
| Vault boundary | Yes |
| Canonical `vault_id` on projects + link sync | Yes (`20260901140000_vault_core_schema.sql`) |
| `vault_sheets` + `current_seal_id` | Yes |
| Vault Thread entity | Yes (`vault_threads`, `vault_thread_sheets`) |
| GOS delete removed (immutable) | Yes |
| Code sheets via git (TEROS) | Yes (`POST .../sheets/code`) |
| GOS geometry seals | Yes |
| TEROS collab loop | Yes |
| Echo Seal + Moments | Yes |
| Vault-at-T Chronicle snapshot | Planned |

---

## Next (after Phase 1 sign-off)

See [`vault-readiness.md`](vault-readiness.md) for the step-by-step gate.

- Vault-at-T Chronicle snapshot (composite at time T)
- Desk UI for thread picker on Knife / new sheet
- Phase 2 add paths in [`vault-entry-paths.md`](vault-entry-paths.md)
