# GOS Architecture, Security, and Build Plan

**GOS** = Geometry Object Store (OOO memory infrastructure)  
**Goal (v1):** Work with **every CAD file** (Mode B: sheet Seal → pieces → exact download).  
**Later:** Collaboration polish, Assemble across sheets, more host plugins.  
**Shipped / shipping:** Lanes, concurrent Seal, Mode A contract, **Zip API** (same-sheet human rejoin; see [gos-zip.md](gos-zip.md)).
**Laws:** [gos-laws.md](gos-laws.md) · **Pool ADR:** [003](decisions/003-content-addressed-geometry-pool.md) · **Esi CAS:** `new/esi/docs/ooo-content-addressing-spec.md`

GOS is **Git-like only where immutability helps**. It is **better for CAD** where Git is weak: huge binaries, no line merge, intentional Seals, machine + pool.

---

## 1. Product cut (what we build now vs later)

| Now (GOS v1) | Later |
|--------------|--------|
| Any CAD sheet → Seal | Invite / collab seats |
| Pieces in pool (file + chunks) | Lanes, Knife, Zip |
| Exact download / materialize | Plugins (Mode A deltas) |
| **Public monthly pay** (no beta code) | Live Mist, merge room |
| Single-user vault binding | Multi-writer ACL |

Do not block v1 on collaboration. Auth + **monthly subscription** required so pool is not a public dump. Beta invite codes are **not** part of GOS.

---

## 2. Code architecture

### 2.1 Layers

```
┌─────────────────────────────────────────────────────────┐
│  Clients                                                 │
│  GOS CLI / Desk sync  ·  (later) CAD plugins             │
└───────────────────────────┬─────────────────────────────┘
                            │ HTTPS + session
┌───────────────────────────▼─────────────────────────────┐
│  Esi edge (Next)                                         │
│  /api/gos/*  auth · quota · presign · moment CRUD        │
└───────────────────────────┬─────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────┐
│  GOS Core services                                       │
│  PieceStore (CAS) · MomentStore · Manifest · Materialize │
└───────────────────────────┬─────────────────────────────┘
                            │
┌───────────────┬───────────▼───────────┬─────────────────┐
│  Postgres     │  Object storage       │  OOO Core (opt) │
│  moments,     │  cas bytes            │  later Land     │
│  pieces meta, │  (Supabase/S3)        │                 │
│  vaults       │                       │                 │
└───────────────┴───────────────────────┴─────────────────┘
```

**Reuse:** `cas_objects`, `state_files`, `states` / projects as vaults, `lib/cas/presign-handler.ts`, `lib/db/states.ts`.  
**New surface name:** `gos` APIs and client so product language stays CAD-native.

### 2.2 Core types (v1)

```
Piece {
  hash_algo: "sha256"
  blob_hash: string
  byte_size: number
  storage_path: string
  kind: "sheet_chunk" | "sheet_whole" | "geometry"  // geometry later
}

SheetManifest {
  sheet_key: string          // stable id or relative path
  original_filename: string
  ext: string
  total_size: number
  chunk_size?: number
  chunks: [{ index, blob_hash, byte_size }]  // one chunk = whole file if unchunked
}

Moment {
  id, vault_id, parent_moment_id?
  actor_id, created_at
  label: string              // human Seal label
  sheet_key
  manifest: SheetManifest
  mode: "sheet_file"         // v1 only; "host_delta" later
}
```

### 2.3 v1 operations

| Op | Behavior |
|----|----------|
| `gos piece has` | Does pool have hash? |
| `gos piece put` | Upload bytes if missing; server re-hashes; reject mismatch |
| `gos seal` | Create Moment + manifest; require all piece hashes present |
| `gos log` | List moments for vault/sheet (newest first) |
| `gos materialize` | Signed URLs / stream for all chunks of a moment → assemble exact file |
| `gos head` | Tip moment for sheet (single tip in v1) |

### 2.4 Chunking (heavy CAD)

1. Default: content-defined or fixed-size chunks (e.g. 4 MiB) for files over threshold (e.g. 64 MiB).  
2. Small files: single piece (`sheet_whole`).  
3. Seal uploads **only missing** chunk hashes.  
4. Materialize concatenates chunks in order → **bit-exact** original file.

This is how GOS is “like Git objects, better for CAD size.”

### 2.5 Suggested code layout

**Esi (`new/esi`):**

```
lib/gos/
  types.ts
  hash.ts              # sha256 stream helpers
  chunk.ts             # split / assemble
  piece-store.ts       # wrap cas_objects + storage
  moment-store.ts      # wrap states or gos_moments table
  quota.ts
  materialize.ts
app/api/gos/
  pieces/has/route.ts
  pieces/presign/route.ts
  pieces/complete/route.ts
  seal/route.ts
  moments/route.ts
  materialize/route.ts
```

**Client (Desk or `packages/gos-cli`):**

```
gos init | seal | log | pull | status
```

**OOO Core:** optional later for Mode A; v1 can live entirely on Esi CAS + vaults.

### 2.6 Mapping to existing tables (pragmatic v1)

| GOS | Existing |
|-----|----------|
| Vault | `projects` |
| Moment | `states` (or new `gos_moments` if cleaner) |
| Piece | `cas_objects` |
| Manifest | `state_files` rows + JSON sidecar / `source_relative_path` |
| Sheet key | `source_relative_path` or dedicated `sheet_key` |

Prefer **extend CAS path** over a second blob store. Add `gos_*` only if `states` semantics fight CAD sheet model.

---

## 3. Security architecture

### 3.1 Threats (CAD-sized)

| Threat | Mitigation |
|--------|------------|
| Unauthorized download of multi-GB IP | Auth on every piece URL; vault ACL; short-lived signed URLs |
| Quota abuse / cost bomb | Enforce max file size, vault bytes, rate limits before presign |
| Hash spoof (claim small hash, upload huge) | Server streams and hashes; size must match declare |
| Hash collision / wrong piece | `sha256` + size; verify on complete |
| Path traversal in sheet keys | Normalize; reject `..`; vault-scoped keys |
| Cross-vault piece leakage | Authorize via vault membership; do not allow raw hash fetch without vault capability |
| Malware upload | Type allowlist + size; malware scan later; never execute pieces |
| Signed URL leak | TTL minutes; method-scoped; optional content-length |

### 3.2 AuthZ rules (v1, pre-collab)

1. Caller must have Esi session.  
2. **Write / read GOS:** active **monthly subscription** (public GOS Core) or staff. **No beta invite code.**  
3. Free account: **no** GOS write; `/explore` only.  
4. Piece GET by hash alone is **forbidden**. Always: `vault_id + moment_id` or `vault_id + hash` with membership check.  
5. Checkout: `POST /api/gos/checkout` → Stripe subscription; webhook fulfills `user_subscriptions` as today.

### 3.3 Trust boundary

```
Client may propose hash/size
Server always:
  - authenticates
  - checks quota
  - re-hashes on ingest
  - stores under server-chosen storage_path
  - issues short-lived signed URLs only
```

### 3.4 Secrets and storage

- No public buckets for CAD pieces.  
- Service role only on server for CAS insert.  
- RLS on `cas_objects` must not allow “read any hash globally”; tighten to vault-linked access as CAS matures (today owner-scoped policies exist; evolve to vault capability).  
- Audit: seal events, bytes added, materialize requests (`provenance_events` or `gos_audit`).

### 3.5 Integrity

1. Seal fails if any manifest hash missing in pool.  
2. Materialize verifies length; optional full re-hash for “verify” command.  
3. Corrupt blob → integrity fail, do not silently serve.

---

## 4. “Like Git but better for CAD”

| Git | GOS v1 |
|-----|--------|
| Blob by hash | Piece by hash |
| Commit | Moment / Seal (intentional, not every save) |
| Tree | Sheet manifest (chunk list) |
| Branch/merge | **Out of v1** (later lanes / Zip, human only) |
| Text-friendly | Binary-first, chunked |
| Working tree | Local CAD file on machine |
| Remote | GOS pool |

Better for CAD: chunked huge files, no fake text merge, Seal ≠ Save, pool + machine.

---

## 5. Build phases (fire order)

### Phase G0 — Contract + security skeleton (this doc)

- [x] Laws + architecture  
- [x] `/api/gos/*` routes + `lib/gos/*`  
- [x] Entitlement gate: paid Core for write (`requireGosWriteAccess`)  
- [x] Migration `gos_moments`  

### Phase G1 — Piece store hardened

- [x] `cas_objects` dedupe on put (`gosLookupPiece` / complete)  
- [x] Presign → upload → complete with size check  
- [x] Plan max sheet size gate  
- [ ] Full server re-hash of uploaded bytes (stream verify) — follow-up  
- [x] Unit tests: chunk plan + access  

### Phase G2 — Sheet Seal + materialize (every CAD)

- [x] Chunk planner (`planGosChunks` + `POST /api/gos/plan`)  
- [x] `seal` creates moment + manifest (`gos_moments`)  
- [x] `materialize` signed chunk URLs (client concat = bit-exact)  
- [x] Any binary sheet (no extension allowlist on GOS seal)  
- [ ] Client round-trip QA: `.3dm` `.rvt` `.dwg` `.skp` `.ai`  

### Phase G3 — GOS client downloadable

- [x] CLI: `packages/gos-cli` (`init`, `seal`, `log`, `pull`, **`status`**)  
- [x] Desk: GOS Seal / GOS Pull in composer (`gos-client.js` + `writeBinaryFileInFolder`)  
- [x] Show bytes uploaded vs reused on Seal status line  
- [x] **`.gos` owns local history**; cheap status (size+mtime) — [gos-local-history.md](gos-local-history.md)  
- [ ] Local piece object cache under `.gos/objects` (optional)  

### Phase G4 — Collaboration (after G0–G3 solid)

- [x] Collaborator ACL on vault (`getProjectRole` + Seal roles)  
- [x] Invite limits via existing `project_collaborators` + `maxCollaborators` (Core-class 5; paid add-on SKU later)  
- [x] Concurrent seal policy: tip + `lane_key`; auto `concurrent-*` lane; `CONCURRENT_SUBMIT` (no silent overwrite)  
- [x] Migration `20260724120000_gos_lanes_and_host_delta.sql`  

### Phase G5 — Plugins (Mode A)

- [x] Universal `host_delta` contract ([gos-host-delta-contract.md](gos-host-delta-contract.md)) + same pool  
- [x] Rhino adapter service: `GosHostDeltaService` (Seal geometry pieces + materialize plan)  
- [ ] Host Land apply into open Rhino doc (wire History / Land UI)  
- [ ] Illustrator / Revit adapters (same contract)  

---

## 6. Acceptance tests (v1 must pass)

1. Seal 5GB (or test double) once → pool bytes ≈ file size (plus small metadata).  
2. Seal unchanged file again → ~0 new pool bytes.  
3. Change one chunk region → upload ≈ that chunk, not full 5GB.  
4. Materialize moment → byte-identical to original (`sha256` match).  
5. Unauthenticated materialize → 401.  
6. Free user seal → 402/403.  
7. Hash mismatch on complete → reject, no orphan trust.  
8. Unknown extension under policy → still seals if “any CAD binary” mode on.

---

## 7. Non-goals (v1)

- Auto-merge CAD  
- Plugin-required path  
- Free pool hosting  
- Global content-addressed CDN of all users’ hashes without ACL  

---

## 8. One-liner for eng

> Build GOS as a **secured CAS + sheet moments** on Esi: every CAD file Seals into hashed pieces, exact materialize for owners on paid Core; collaboration and plugins plug into the same pool later.

## 9. API quick reference (shipped)

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/gos/checkout` | **Public** monthly subscribe (no invite) |
| POST | `/api/gos/plan` | Chunk plan for a sheet size |
| POST | `/api/gos/pieces/has` | Piece already in pool? |
| POST | `/api/gos/pieces/presign` | Signed upload URL |
| POST | `/api/gos/pieces/complete` | Register CAS after PUT |
| POST | `/api/gos/seal` | Create moment (all pieces required) |
| GET | `/api/gos/moments` | List / head moments |
| POST | `/api/gos/materialize` | Signed chunk URLs → exact file |

Migration: `new/esi/supabase/migrations/20260716010000_gos_moments.sql`  
Code: `new/esi/lib/gos/*`  
CLI: `new/esi/packages/gos-cli` (`gos init|seal|pull|log`)  
Env: `STRIPE_PRICE_GOS_MONTHLY` (falls back to beta monthly price if unset)

### G4 / G5 API notes

| Field / mode | Meaning |
|--------------|---------|
| `lane_key` | Tip namespace; default `main` |
| `parent_moment_id` | Expected tip; stale → concurrent lane |
| `mode: sheet_file` | Mode B any CAD binary (forever) |
| `mode: host_delta` | Mode A host geometry pieces (adapters) |
| `concurrent: true` | Seal saved; check `your_lane_key` / message |

Seat invites: `POST /api/projects/[id]/collaborators` (existing Mist/GOS vault ACL).
