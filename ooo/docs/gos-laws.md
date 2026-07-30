# GOS Laws (CAD-native)

**GOS** = Geometry Object Store  
**Role:** The OOO memory infrastructure piece that stores CAD work as **immutable pieces + moments**, so commits are not “re-save the whole file,” and any moment can be rebuilt exactly.  
**Status:** Draft laws for GOS client + Core pool. Complements [OOO Laws](ooo-laws.md) and [ADR-003](decisions/003-content-addressed-geometry-pool.md).  
**Build plan / security / code architecture:** [gos-architecture.md](gos-architecture.md) (v1 = every CAD sheet; collab later).

GOS may *remind* people of Git (objects, history, branches). It is **not** Git reasoning. Rules come from **CAD practice**: design acts, sheets, vaults, Land, binaries, and human merge.

---

## Stance

> A CAD commit is a **design moment**: what changed in the model, stored as pool pieces.  
> Download / Land rebuilds that moment. The product is time travel for design, not source-control cosplay.

If a rule helps text repos but hurts CAD (auto-merge binaries, line diffs, “stage hunks”), it does **not** belong in GOS.

---

## Vocabulary (CAD first)

**What we ship today:** a **sheet** is one CAD file (`.3dm`, `.rvt`, `.dwg`, …). Sheets **live in a vault**. Seal, pull, status, and concurrent lanes are per sheet. Vault mode batches many sheets; it does not turn the vault into one blob.

| GOS term | Meaning | Not this |
|----------|---------|----------|
| **Vault** | Project memory container (holds many sheets) | “repo” as the product word |
| **Sheet** | One CAD file under a vault | spreadsheet; the whole vault |
| **Moment** | One committed design act on the timeline | git commit message culture |
| **Piece** | Content-addressed object in the pool (geometry, chunk, or canonical buffer) | loose “blob” slang in UI |
| **Head** | Current tip of a lane / sheet | detached HEAD rituals |
| **Lane** | Parallel design direction (main, study, facade, …) | git branch trivia |
| **Seal** | User-intentional moment (not CAD autosave) | save ≠ commit |
| **Land** | Make the host / folder match a moment exactly | checkout as a metaphor only |
| **Knife** | New sheet / window, same vault | orphan branch |
| **Zip / Marriage** | Human rejoin of two directions | automatic merge |

---

## Law 1 — Moments over filesaves

1. **Autosave is not a GOS moment.** Local CAD save may stay on disk; GOS only records an intentional Seal (or a host-defined design-act boundary).
2. **A moment answers:** who, when, which sheet/vault, what changed, which pool pieces.
3. **Genesis** is the first moment on a new vault/sheet (“project genesis”).
4. Moments are **append-only**. Do not rewrite history to “fix” a bad save; add a new moment or Land then Seal again.

---

## Law 2 — Pieces, not whole-model copies

1. GOS stores **pieces** in a content-addressed pool. Keys are hashes of canonical (or chunk) bytes.
2. A moment **references** pieces. It must not embed full model bytes in the record.
3. **Upload only missing pieces** (`pool_has` / hash check). Unchanged geometry is never re-stored.
4. **Exact rebuild** at a moment = fetch required pieces + apply moment record (and checkpoints if used).
5. Full-model snapshots are **checkpoints** (acceleration), not the default every Seal. Never checkpoint on every moment.

---

## Law 3 — Two ingest modes (both are GOS)

CAD reality: not every tool has a connector on day one.

| Mode | When | What a moment stores | Exact download |
|------|------|----------------------|----------------|
| **A. Host / plugin** | Rhino, Revit, … adapter present | Entity/geometry/spatial deltas + piece hashes | Land exact design state in host |
| **B. Sheet file** | Any CAD file, no adapter | File or chunk manifest + piece hashes | Bit-exact file assemble |

1. Mode B is valid GOS. It is still CAD storage, not “Git LFS with a different name.”
2. Mode A is the preferred path for daily modeling cost.
3. Same vault may contain both modes over time; do not fork the pool per mode.
4. UI must be honest: Mode B Seals can be large; Mode A Seals should stay small after first fill.

---

## Law 4 — Identity is CAD identity

1. **Piece hash** proves bytes integrity and dedupe. It is not “same design intent.”
2. **Node / native ref** (`host:stable-id`) is object identity across moments when a host adapter exists.
3. Renaming a sheet path does not create new geometry pieces if bytes (or node geometry) unchanged.
4. Cross-tool “same shape” dedupe is **best-effort** (canonical buffers). Never promise Revit ≡ Rhino hash equality.

---

## Law 5 — Lanes are design directions

1. A **lane** is a parallel design direction on a vault/sheet family (study vs client, option A/B). Default lane key = `main`.
2. Contributors do not silently overwrite **main** / protected tips. Concurrent Seals follow OOO concurrent-submit rules: **keep both moments**; the loser lands on an auto `concurrent-*` lane (`CONCURRENT_SUBMIT`). No text merge. No silent last-write-wins.
3. Tip of a sheet = newest moment on `(sheet_key, lane_key)`. Seal should send `parent_moment_id` = tip the client believes.
4. **Knife** = intentional named lane or new sheet / host window soft-linked in the same vault until Zip. Concurrent lanes are system-created; Knife lanes are user-named.
5. **Fork** = new vault when the work should diverge as its own project memory.

---

## Law 6 — Rejoin is human (Zip)

1. CAD binaries do **not** auto-merge like text.
2. Zip / Marriage = propose, compare, human choose: theirs / yours / new integration moment.
3. **Same sheet only.** Zip rejoins two lanes / moments of one `sheet_key` (one CAD file). Never Zip across different files or formats. Cross-file work is Link, Pull, Assemble, or checkpoint (not Zip).
4. **Geometry output is the product.** The host applies accepted ops (transfer in place, keep theirs, boolean, …) with preview; Zip Seals the **post-merge** file or host_delta pieces so Land/pull shows the merged model. Ops are audit; bytes are truth.
5. Hashes classify conflicts (same piece = no binary conflict; different piece same path = decision required).
6. GOS never invents geometry to “resolve” a conflict.
7. API: `POST /api/gos/zip` (see [gos-zip.md](gos-zip.md)). Ours must be the into-lane tip (`409 ZIP_STALE_OURS` if not).

---

## Law 7 — Land is the product of history

1. **Land / materialize** makes the working sheet match moment `at` exactly (host canvas or assembled files).
2. After Land, rebaseline capture so the next Seal does not emit fake create/delete noise.
3. **Return to latest** must always exist.
4. Preview (scrub) may be non-destructive; Land is the commit-to-workspace step.
5. **Seal = Landable moment:** browsing a Seal tip or its span moments uses the same Land path as any moment (all OOO models with Land). See [ooo-laws](ooo-laws.md) Law 3.6.

---

## Law 8 — Vault binding + local `.gos` history

1. One active vault per connected sheet session unless the user Forks or explicitly switches.
2. A vault working tree is a **local folder**. **`.gos/` owns local history** (tip refs, moment records, status index). The Esi pool owns shared CAS for collab sync.
3. Anchor minimum: `vault_id`, endpoint, engine profile, `document_key` / sheet id, last synced moment (in `.gos` and/or host anchor).
4. Stale vault (gone on Core) → clear local anchor and start clean; do not trap the designer in API errors.
5. **`gos status` must stay cheap:** compare size + mtime to `.gos/index` by default. Full-file hash only on Seal or explicit verify (`--hash`).

---

## Law 9 — Cost and product honesty

1. GOS is a **public monthly product** (GOS Core). Create an account, pay monthly, Seal. **No beta invite code.**
2. Looking on `/explore` stays free. Sealing, pool writes, and materialize require an active monthly subscription (or staff).
3. Quotas meter **pool bytes and seats**, not vanity “number of commits.”
4. Client should show **bytes uploaded vs sheet size** so users see when Mode A/chunking is working.
5. Checkout: `POST /api/gos/checkout` (invite_required: false).

---

## Law 10 — Trust gates (CAD)

| Gate | Meaning |
|------|---------|
| **G0** | Seal whole sheet file; hash; exact download assemble (any CAD) |
| **G1** | Chunked sheet Seal; partial re-upload on small disk-level change |
| **G2** | Host capture: moments from design acts; pool pieces for geometry |
| **G3** | Land exact spatial + object set at moment |
| **G4** | Land exact shape / appearance channels for that host |
| **G5** | Zip UX: human rejoin with compare; no silent main overwrite |

Ship G0/G1 for “every CAD.” Ship G2+ per host plugin. Do not block G0 on plugin readiness.

---

## Similar to Git (mapping only, not the design source)

Use this table for eng intuition. **Do not use Git names in the designer UI.**

| Git-ish idea | GOS CAD rule |
|--------------|--------------|
| Content-addressed objects | Pieces in the pool (Law 2) |
| Commit | Moment / Seal (Law 1) |
| Branch | Lane / Knife direction (Law 5) |
| Checkout | Land / materialize (Law 7) |
| Merge | Zip / Marriage, human only (Law 6) |
| Clone | **`gos clone`**: new working-tree folder + `.gos` + pull vault tip sheets |
| Working tree | Local **folder of CAD sheet files** |
| Push | Seal: upload missing **pieces** + create moment |
| Pull / fetch | Materialize tip sheets into working tree |
| Branch | **Lane** (design direction). Not Git branch culture; Zip is human |

| `.git` | **`.gos`** (local history; status index; tip refs) |

### Pieces by hash (not “blobs by hash”)

Same CAS idea as Git blobs: **hash of bytes = identity**. GOS says **piece** on purpose:

| | Git “blob” | GOS “piece” |
|--|------------|-------------|
| What it is | Opaque file bytes in a code repo | CAD storage unit in a design vault |
| Kinds | Basically one kind | `sheet_whole`, `sheet_chunk`, **`geometry`** (Mode A) |
| Product language | Engineer / Git | CAD / design memory |
| UI risk | “Blob” sounds like Git LFS cosplay | “Piece” matches Seal → pieces → exact rebuild |

So: **same mechanism** (content-addressed bytes). **Different word** so designers and eng do not import Git’s whole model. Under the hood you still store `blob_hash` in APIs for interoperability with `cas_objects`.

---

## Non-goals

- Line-based diff/merge as the primary UX  
- Rewriting moments (rebase theater) as a normal designer action  
- Promising zero storage of large models (unique pieces must live in the pool once)  
- Requiring a plugin before any CAD can Seal (Law 3 Mode B)

---

## Implementation pointers

| Concern | Existing home |
|---------|----------------|
| Pool + records | `ooo/docs/storage.md`, ADR-003 |
| Host Land / capture | `ooo/docs/ooo-laws.md` |
| Esi CAS rollout | `new/esi/docs/ooo-content-addressing-spec.md` |
| Modules | `OOO-COMMIT-1`, file/pointer modules |

**Build order:** G0 exact sheet Seal → G1 chunking → GOS client download → G2+ per CAD plugin into the same pool.

---

## One-liner

> **GOS is CAD memory:** intentional moments, content-addressed pieces, lanes and human Zip, Land for exact return — Git-like only where object immutability helps, never where text-merge thinking hurts design files.
