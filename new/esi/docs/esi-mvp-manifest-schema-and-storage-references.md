# Esi MVP+ â€” Manifest schema and storage-reference design

**Status:** Planning only.  
**Purpose:** Define the exact **manifest shape**, how **state files reference stored blobs** across commits, how **deleted files** are represented, and how Esi can reconstruct any historical folder state safely.

**Related:** `esi-mvp-folder-linked-commits-and-manifest-versioning.md`, `esi-mvp-project-timeline-security-and-sync.md`, `esi-mvp-state-versioning-restore-and-compare.md`, `esi-mvp-sync-client-state-machine.md`, `esi-mvp-lanes-tags-lineage-data-model.md`.

---

## 1. Why this doc exists

The folder-linked versioning doc defines the product model:

- folder is the working source
- each commit creates a new immutable state
- each state represents the whole folder logically
- only changed files should upload physically

To make that real, we need a precise answer to:

1. What exactly is a **manifest**?
2. How does a state reuse unchanged files from earlier states?
3. How do we represent **deleted** files without breaking history?
4. How do we rebuild the folder for any chosen historical state?

This document answers those questions.

---

## 2. Core design principle

Each state should be treated as:

> a complete logical snapshot of the tracked folder, backed by explicit references to stored blobs

That means:

- **manifest** = full description of the state
- **blob store** = actual file bytes
- **storage reference** = pointer from manifest entry to blob

So:

```text
State = EventMetadata + Manifest
Manifest = FileEntries[]
FileEntry = PathMetadata + BlobReference + ChangeSemantics
```

---

## 3. Recommended data model

## 3.1 Concepts

| Concept | Meaning |
|--------|---------|
| **State** | One recorded commit in a project timeline |
| **Manifest** | Full tracked folder map for that state |
| **Blob** | Actual stored file bytes |
| **Blob reference** | Stable way a file entry points to its bytes |
| **Deleted entry** | File existed earlier but is absent in this state |

---

## 4. State-level manifest schema

## 4.1 State metadata

Recommended manifest-level metadata:

- `manifest_version`
- `project_id`
- `state_id`
- `parent_state_id`
- `created_at`
- `created_by`
- `commit_message`
- `lane_key`
- `lineage_type`
- `root_path_fingerprint` (optional later)
- `entry_count`

### Example

```json
{
  "manifest_version": 1,
  "project_id": "proj_123",
  "state_id": "state_456",
  "parent_state_id": "state_455",
  "created_at": "2026-03-18T22:14:00Z",
  "created_by": "user_abc",
  "commit_message": "Midreview drawings aligned to Rhino v3",
  "lane_key": "drawings",
  "lineage_type": "derived_from",
  "entry_count": 18,
  "files": []
}
```

---

## 5. File-entry schema

Each manifest file entry should describe the file as it exists in that state.

## 5.1 Required fields

- `relative_path`
- `basename`
- `file_size_bytes`
- `mime_type`
- `sha256`
- `artifact_role`
- `change_type`
- `blob_ref`

## 5.2 Recommended optional fields

- `lane_hint`
- `preview_of`
- `deleted_at`
- `source_device_id`
- `modified_at_local`
- `sort_key`

## 5.3 Example file entry

```json
{
  "relative_path": "drawings/plan-v3.ai",
  "basename": "plan-v3.ai",
  "file_size_bytes": 28400291,
  "mime_type": "application/octet-stream",
  "sha256": "b8d63d7e...",
  "artifact_role": "primary",
  "change_type": "modified",
  "blob_ref": {
    "blob_id": "blob_92d1",
    "storage_path": "user_1/proj_123/blob_92d1",
    "storage_provider": "supabase-storage"
  }
}
```

---

## 6. Blob-reference model

## 6.1 Why a blob reference exists

If two states contain the same unchanged file, Esi should not need to upload or duplicate that file again.

So manifest entries should point to a reusable storage identity.

## 6.2 Recommended shape

```json
{
  "blob_id": "blob_92d1",
  "storage_path": "user_1/proj_123/blob_92d1",
  "storage_provider": "supabase-storage"
}
```

## 6.3 Identity rule

The blob identity should be stable for the exact file bytes.

Recommended future rule:

- `blob_id` derived from content hash internally
- or separate UUID keyed to a blob table that also stores the hash

Either way:

- multiple states may point to the same blob
- a blob must remain available while any state references it

---

## 7. Change semantics per file

Each file entry needs explicit meaning, not just a path and blob.

Recommended `change_type` values:

- `added`
- `modified`
- `unchanged`
- `deleted`

## 7.1 Added

File appears in current state but not in parent state.

## 7.2 Modified

Same relative path exists in parent, but hash changed.

## 7.3 Unchanged

Same relative path, same hash, same blob can be reused.

## 7.4 Deleted

File existed in parent state, but not in this state.

Important:

- `deleted` entries belong in the manifest for historical clarity
- they should not point to an active current-file blob for this state
- they do **not** delete or invalidate the historical blob from earlier states

### Example deleted entry

```json
{
  "relative_path": "exports/old-board.pdf",
  "basename": "old-board.pdf",
  "artifact_role": "primary",
  "change_type": "deleted",
  "sha256": "prev_hash_value",
  "blob_ref": null
}
```

---

## 8. Artifact roles

Each file entry should declare its role in the state.

Recommended MVP+ roles:

- `primary`
- `preview`
- `supporting`

### Meaning

- `primary` = authoritative source artifact for restore
- `preview` = compare / thumbnail / viewer helper
- `supporting` = extra project artifact that belongs in the state but is not the main restore target

Examples:

- `model/main.3dm` -> `primary`
- `model/previews/front.png` -> `preview`
- `references/materials.pdf` -> `supporting`

This keeps the manifest flexible for folder-level commits.

---

## 9. Canonical manifest example

```json
{
  "manifest_version": 1,
  "project_id": "proj_123",
  "state_id": "state_456",
  "parent_state_id": "state_455",
  "created_at": "2026-03-18T22:14:00Z",
  "commit_message": "Pin-up package before client review",
  "lane_key": "presentation",
  "files": [
    {
      "relative_path": "presentation/review-deck.indd",
      "basename": "review-deck.indd",
      "file_size_bytes": 10293847,
      "mime_type": "application/octet-stream",
      "sha256": "abc123",
      "artifact_role": "primary",
      "change_type": "modified",
      "blob_ref": {
        "blob_id": "blob_a1",
        "storage_path": "user_1/proj_123/blob_a1",
        "storage_provider": "supabase-storage"
      }
    },
    {
      "relative_path": "presentation/review-deck-preview.pdf",
      "basename": "review-deck-preview.pdf",
      "file_size_bytes": 530442,
      "mime_type": "application/pdf",
      "sha256": "def456",
      "artifact_role": "preview",
      "change_type": "modified",
      "preview_of": "presentation/review-deck.indd",
      "blob_ref": {
        "blob_id": "blob_a2",
        "storage_path": "user_1/proj_123/blob_a2",
        "storage_provider": "supabase-storage"
      }
    },
    {
      "relative_path": "model/main.3dm",
      "basename": "main.3dm",
      "file_size_bytes": 40399200,
      "mime_type": "application/octet-stream",
      "sha256": "samehash789",
      "artifact_role": "supporting",
      "change_type": "unchanged",
      "blob_ref": {
        "blob_id": "blob_prev_model",
        "storage_path": "user_1/proj_123/blob_prev_model",
        "storage_provider": "supabase-storage"
      }
    }
  ]
}
```

---

## 10. Manifest diff algorithm

When committing a new folder state:

```text
INPUT:
  parent_manifest
  current_folder_scan

FOR each tracked relative_path:
  IF path not in parent_manifest:
    mark added
  ELSE IF hash changed:
    mark modified
  ELSE:
    mark unchanged

FOR each path in parent_manifest not in current_folder_scan:
  mark deleted
```

### Output

- full new manifest
- upload set = `added` + `modified` + any new previews
- reused references = `unchanged`
- deletion markers = `deleted`

---

## 11. Restore algorithm

This is the critical payoff of the manifest model.

To restore a historical folder state:

```text
INPUT: state_id

1. load manifest for state_id
2. create target restore plan
3. for each file entry:
     if change_type == deleted:
       ensure file is absent in restored output
     else:
       fetch blob via blob_ref
       materialize at relative_path
4. apply overwrite policy
5. complete restore
```

## 11.1 Key principle

Restore does **not** need to infer from the current disk folder.

It should reconstruct the selected historical state from:

- manifest entries
- referenced blobs

That is what makes restore trustworthy.

---

## 12. Blob lifecycle and retention

Because multiple states may reference the same blob:

- deleting one state must not remove a blob still referenced elsewhere

So long-term storage needs some form of reachability logic.

Recommended concepts:

- `blob_id`
- reference count or equivalent reachability scan
- background cleanup of truly unreferenced blobs only

This can be implemented later, but the planning model should assume it from the start.

---

## 13. Security implications

The manifest itself becomes sensitive project metadata.

It may reveal:

- internal file names
- folder structure
- design process stages
- deleted-but-historical artifact names

So security rules should apply to:

- manifests
- blob references
- restore plans
- download URLs

### Required rules

- manifests are private unless project sharing explicitly allows access
- raw storage paths are never exposed as public permanent URLs
- download/restore uses signed URLs or server-mediated streaming
- deleted entries remain visible only to authorized viewers

---

## 14. MVP+ recommendation

For the first folder-linked implementation:

1. introduce one manifest per state
2. support one primary file plus optional previews/supporting files
3. reuse unchanged blob references
4. record deletions in manifest
5. reconstruct restores strictly from manifest + blob refs

Avoid early complexity like:

- merge manifests from multiple parents
- cross-project blob sharing
- public manifest exposure
- smart semantic conflict resolution

---

## 15. Suggested future schema direction

Possible future tables:

- `state_manifests`
- `state_manifest_entries`
- `blobs`

Conceptually:

```text
states
  -> state_manifests
       -> state_manifest_entries
            -> blobs
```

That separates:

- state event metadata
- manifest structure
- storage identity

and is cleaner than overloading `state_files` forever if folder-linked commits become first-class.

---

## 16. Summary

The clean model is:

- every state has a **manifest**
- every manifest entry describes a file path in that state
- each non-deleted file points to a **blob reference**
- unchanged files reuse existing blob references
- deleted files are explicit manifest entries
- restore reconstructs the chosen historical folder from manifest + blobs

This is the missing structural layer that makes folder-linked project versioning reliable, storage-efficient, and safe to restore.

