# GOS Mode A (`host_delta`) contract

**Audience:** CAD host adapters (Rhino first; Illustrator, Revit, … next).  
**Pool:** Same GOS CAS as Mode B (`sheet_file`).  
**Mode B stays forever** for every CAD file with no adapter.

## Seal body (`POST /api/gos/seal`)

```json
{
  "vault_id": "<uuid>",
  "mode": "host_delta",
  "label": "Massing nudge",
  "sheet_key": "tower.3dm",
  "host_tool": "rhino",
  "document_key": "stable-doc-id",
  "parent_moment_id": "<tip or null>",
  "lane_key": "main",
  "baseline_moment_id": "<optional Mode B moment>",
  "pieces": [
    { "index": 0, "blob_hash": "<sha256>", "byte_size": 1234, "kind": "geometry" }
  ],
  "host_payload": { "entities": [], "note": "opaque to GOS core" }
}
```

Upload pieces first via `/api/gos/pieces/*` (same as Mode B).

## Concurrent Seals

If `parent_moment_id` is not the tip of `(sheet_key, lane_key)`, the moment is still saved on a `concurrent-*` lane. Response includes `concurrent: true` and `code: "CONCURRENT_SUBMIT"`.

## Land / materialize

`POST /api/gos/materialize` returns `assemble: "host_apply_pieces"` and signed piece URLs. The **host** applies pieces to the open document (exactness per GOS trust gates G2+).

## Adapter checklist

1. Hash geometry buffers → upload missing pieces  
2. Seal `host_delta` with `host_tool`  
3. On pull/Land: download pieces + apply; never invent merge geometry  
4. Keep Mode B Seal available for whole-file export / any CAD without adapter  

## Zip (same sheet)

After human Accept of a lane rejoin, call `POST /api/gos/zip` with Mode A pieces **or** Mode B file chunks. Server attaches `host_payload.zip` / `manifest.zip`. Full contract: [gos-zip.md](gos-zip.md).
