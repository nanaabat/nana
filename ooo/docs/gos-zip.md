# GOS Zip (same-sheet human rejoin)

**Audience:** Desk, gos-cli, Rhino (and later Revit) adapters.  
**Laws:** [gos-laws.md](gos-laws.md) Law 6 · **Mode A:** [gos-host-delta-contract.md](gos-host-delta-contract.md)  
**Echo note:** Vault-level Zip inbox (`echo-zip.md`) is a different product surface. This doc is **GOS lane Zip on one CAD sheet**.

---

## Hard rules

1. **Same sheet only.** Zip rejoins two moments / lanes of the **same `sheet_key`** (same `.3dm`, `.rvt`, …). Never merge `tower.3dm` with `site.dwg`.
2. **Host applies geometry.** GOS never invents merge solids. Preview → human accept → host writes document → Zip Seals **post-merge** bytes.
3. **Geometry must be in the request.** Mode B: `chunks` + `file_blob_hash`. Mode A: `pieces` + `host_payload`.
4. **Ours = into-lane tip.** Land `main` (or `into_lane_key`), compare theirs, accept, then Zip. Stale ours → `409 ZIP_STALE_OURS`.
5. **Ops are audit.** Pull materializes sealed pieces/file; it does not re-run Zip ops.

---

## Flow (Rhino v1, Mode B)

```
1. Land main tip of tower.3dm into Working
2. Materialize concurrent lane tip (ghost / reference)
3. Human Zip ops (transfer_in_place, keep_theirs, boolean_union, …) with viewport preview
4. Accept → host saves open document
5. Upload missing pieces → POST /api/gos/zip with post-merge file chunks
6. New moment on main; pullers get merged geometry
```

Mode A later: same flow, Seal `host_delta` pieces + `host_payload.zip`.

---

## `POST /api/gos/zip`

Auth: same as Seal (paid GOS + owner / maintainer / contributor).

### Body (Mode B – whole file after accept)

```json
{
  "vault_id": "<uuid>",
  "mode": "sheet_file",
  "label": "Zip concurrent into main",
  "sheet_key": "tower.3dm",
  "ours_moment_id": "<main tip id>",
  "theirs_moment_id": "<concurrent tip id>",
  "from_lane_key": "concurrent-…",
  "into_lane_key": "main",
  "host_tool": "rhino",
  "ops": [
    { "op": "transfer_in_place", "object_id": "guid-or-id", "remove_source": true },
    { "op": "keep_theirs", "object_id": "…" },
    { "op": "boolean_union", "a": "…", "b": "…" }
  ],
  "original_filename": "tower.3dm",
  "total_size": 1234567,
  "file_blob_hash": "<sha256 of full file>",
  "chunk_size": null,
  "chunks": [
    { "index": 0, "blob_hash": "<sha256>", "byte_size": 1234567, "kind": "sheet_whole" }
  ]
}
```

### Body (Mode A – host_delta)

Same Zip fields, plus:

```json
{
  "mode": "host_delta",
  "host_tool": "rhino",
  "document_key": "tower.3dm",
  "pieces": [
    { "index": 0, "blob_hash": "<sha256>", "byte_size": 400, "kind": "geometry" }
  ],
  "host_payload": { "entities": [] },
  "baseline_moment_id": "<optional; defaults to ours_moment_id>"
}
```

`host_payload.zip` is set by the server from the Zip record (do not omit ops from the top-level `ops` array).

### Success

```json
{
  "ok": true,
  "zip": true,
  "concurrent": false,
  "moment": { "id": "…", "lane_key": "main", "sheet_key": "tower.3dm", "…" },
  "zip_record": { "schema": "gos_zip_v1", "…" }
}
```

Mode B stores `manifest.zip`. Mode A stores `host_payload.zip`.

### Errors

| HTTP | code | Meaning |
|------|------|---------|
| 400 | `ZIP_CROSS_SHEET` | Different `sheet_key` on ours vs theirs |
| 400 | `ZIP_SHEET_MISMATCH` | Body `sheet_key` ≠ moment sheet |
| 400 | `ZIP_NO_GEOMETRY` | Missing chunks/pieces after accept |
| 404 | `ZIP_BAD_MOMENT` | Moment missing / wrong vault |
| 409 | `ZIP_STALE_OURS` | `ours_moment_id` ≠ into-lane tip; Land tip and retry |

Concurrent tip race on Zip still returns `concurrent: true` + `CONCURRENT_SUBMIT` (rare; Zip again after Land).

---

## Ops menu (v1)

| op | Meaning |
|----|---------|
| `keep_ours` | Keep Working object |
| `keep_theirs` | Take theirs into Working |
| `transfer_in_place` | Same world transform, ownership as accepted in host (same file) |
| `boolean_union` / `difference` / `intersection` | Host boolean after valid preview |
| `join` | Host Join |
| `keep_both_offset` | Keep both; explicit offset |
| `reparent` | Layer / group change |
| `instance_swap` | Same insertion; different definition |

Cross-file place-in-place is **not** Zip (use Assemble / Link later).

---

## Rhino adapter checklist

1. Compare: open Working = into tip; load theirs as ghost/reference (same `.3dm` identity).
2. Run host ops with preview; human Accept.
3. Export post-merge file (Mode B) or geometry pieces (Mode A).
4. Upload missing pieces via `/api/gos/pieces/*`.
5. `POST /api/gos/zip` with ops + geometry.
6. On `409 ZIP_STALE_OURS`: Land `into_tip_id`, rebuild preview, re-accept.

Helper: `Ooo.Rhino.GosHostDeltaService.ZipAcceptAsync` (Mode A path) or Desk / `gos zip` (Mode B file).

---

## Not Zip

| Need | Verb |
|------|------|
| Object into another sheet at same XYZ | Assemble / place (later) |
| Live consultant file | Link + Pull tip |
| Many sheet tips as one snapshot | Vault checkpoint |
| Fork vault review handshake | Echo Zip (`echo-zip.md`) |
