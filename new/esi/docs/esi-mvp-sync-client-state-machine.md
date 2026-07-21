# Esi MVP â€” Desktop sync client state machine (planning)

**Status:** **Reference** â€” Electron source not in this repo; use **[esi-desktop-index.md](./esi-desktop-index.md)** for current truth.  
**Purpose:** Define how a desktop sync client should link a local folder to an Esi project and record changes into platform memory smoothly, safely, and predictably.

---

## Implementation notes (added after planning)

The desktop client was an Electron app (source not in this repo). **Hub:** [esi-desktop-index.md](./esi-desktop-index.md). **Contract:** [esi-desktop-contract.md](./esi-desktop-contract.md). Key behavioral details:

| Planned feature | Spec / last build (verify when reshipping) |
|-----------------|---------------------------------------------|
| Folder linking | Via pairing codes from web app |
| File watching | Node.js `fs.watch` with debounce |
| Change detection | SHA-256 hashing for file integrity |
| Commit flow | Manual commits from UI (explicit commit mode) |
| Auth handoff | Browser-based with one-time token exchange |
| Offline queue | Wave 7 — `lib/desktop/offline-commit-queue.ts` + unit tests |
| bubble sidecar | Floating widget with quick commit |
| Auto-updates | Silent background via electron-updater â€” [esi-desktop-operations.md](./esi-desktop-operations.md) |
| Single instance | Only one app/bubble run at a time |
| Version picker | Time-machine codenames (Moment, Echo, etc.) |

**OTA / pushing versions:** `esi-desktop-operations.md` (no reinstall for users after first install).

**Related:** `esi-mvp-workflows-and-algorithms-detailed-plan.md`, `esi-mvp-project-timeline-security-and-sync.md`, `esi-mvp-folder-linked-commits-and-manifest-versioning.md`, `esi-mvp-manifest-schema-and-storage-references.md`, `esi-desktop-contract.md`, `esi-desktop-contract.md`, `esi-desktop-contract.md`, `esi-desktop-contract.md`, `esi-mvp-multi-device-divergence-and-conflict-policy.md`, `esi-desktop-learnings-last-2-days.md`, `esi-mvp-technical-spec.md` Â§6.2.

---

## 1. Goal

The sync client should make this feel true:

> "I work normally on my computer, and Esi helps me turn those changes into recorded states without friction."

The sync client is not a new memory model. It is a **better transport layer** for the same state pipeline:

`detect change` -> `decide whether to record` -> `start` -> `upload` -> `finish`

---

## 2. Core actors

| Actor | Role |
|------|------|
| User | Chooses folder, project, and commit behavior. |
| Sync client | Watches disk, hashes files, queues commits, retries safely. |
| API server | Auth, validation, state rows, signed URLs. |
| Storage | Receives file bytes. |
| Database | Holds `projects`, `states`, `state_files`, `user_devices` later. |

---

## 3. Main sync client states

```text
[unlinked]
  -> [linking]
  -> [linked_idle]
  -> [change_detected]
  -> [debouncing]
  -> [ready_to_commit]
  -> [starting]
  -> [uploading]
  -> [finishing]
  -> [synced]

Side states:
[offline]
[paused]
[error]
```

### State meanings

| State | Meaning |
|------|---------|
| `unlinked` | No folder/project pair exists yet. |
| `linking` | User is pairing a local folder with an Esi project. |
| `linked_idle` | Folder linked; watcher active; no pending changes. |
| `change_detected` | File system event noticed; candidate for a state. |
| `debouncing` | Waiting for file activity to settle. |
| `ready_to_commit` | Stable change exists; waiting for user or auto policy. |
| `starting` | Calling `POST /api/state/start`. |
| `uploading` | Sending bytes to storage. |
| `finishing` | Calling `POST /api/state/finish`. |
| `synced` | Commit completed; local baseline updated. |
| `offline` | Network unavailable; queue locally, do not lose intent. |
| `paused` | Watching suspended by user. |
| `error` | Non-recoverable or needs user attention. |

---

## 4. One-time link flow

### User flow

1. Install/open sync client.
2. Sign in.
3. Choose local folder.
4. Choose existing project or create a project in web first.
5. Confirm pairing.

### Pairing algorithm

```text
INPUT: user U, folder_path F, project_id P

1. ASSERT U owns P
2. NORMALIZE F (absolute path, resolved symlinks policy TBD)
3. STORE local mapping: F <-> P
4. SCAN F for supported files
5. BUILD baseline hashes
6. ENTER linked_idle
```

### Smoothness rules

- Pairing should be explicit, never guessed.
- One folder maps to one primary project in MVP.
- If user chooses a folder with many unsupported files, do not fail; just ignore unsupported entries.

---

## 5. Change detection flow

### Intent

A save on disk should not instantly become a commit. Many creative apps autosave, rewrite temp files, or save in bursts.

### Detection algorithm

```text
ON fs_event(path):
  IF path unsupported THEN ignore
  IF path temp/autosave pattern THEN ignore
  mark path dirty
  transition -> change_detected
  transition -> debouncing
```

### Debounce algorithm

```text
AFTER last fs_event for path:
  wait DEBOUNCE_WINDOW (e.g. 20-30s)
  IF new fs_event arrives THEN restart timer
  ELSE continue to hash
```

### Hash / no-change check

```text
hash_now = sha256(path)
IF hash_now == last_recorded_hash(path, project_id):
  discard candidate
  transition -> linked_idle
ELSE
  transition -> ready_to_commit
```

---

## 6. Commit policy modes

### Mode A â€” explicit commit

Best for MVP:

- Client detects stable change.
- User sees:
  - `Changes detected in Pavilion. Record a new state?`
- User chooses:
  - `Commit now`
  - `Ignore`
  - `Remind me later`

### Mode B â€” auto-draft, manual-commit later

Phase 2+:

- Stable change becomes a `draft`
- User later promotes draft into commit

### Mode C â€” full auto-commit

Not recommended early. Too noisy for creative workflows.

---

## 7. Sync commit algorithm

```text
INPUT: path, project_id, commit_mode, lane?, message?

1. ASSERT linked folder -> project_id mapping exists
2. ASSERT path still exists and is readable
3. sha256 <- compute(path)
4. IF sha256 == last_pushed_sha256 THEN no-op
5. start <- POST /api/state/start(source=sync_client, project_id, ...)
6. PUT bytes to signed upload URL
7. finish <- POST /api/state/finish(state_id, file_id)
8. IF finish success:
     set last_pushed_sha256 = sha256
     set last_pushed_timestamp = now
     transition -> synced
   ELSE
     retry policy
```

---

## 8. Retry and offline handling

### Offline policy

When network is unavailable:

- Stop remote calls
- Keep local queue of commit intents
- Preserve file path, hash, size, timestamp, optional message draft
- Show client status = `Offline; N changes waiting`

### Retry policy

| Failure point | Strategy |
|--------------|----------|
| Before `start` | Retry with backoff; safe |
| After `start`, before upload completes | Retry upload if URL valid; otherwise restart from `start` |
| After upload, before `finish` | Retry `finish` first; avoid duplicate upload |

### Backoff

Recommended:

- 2s
- 5s
- 10s
- 30s
- then user-visible error state

---

## 9. Conflict and edge-case rules

### Same file changed many times quickly

- Debounce collapses burst saves into one candidate.
- Only stable version should be offered for commit.

### File deleted before commit

- Cancel pending commit candidate.
- Show non-blocking note if user was about to commit.

### File renamed

Policy options:

- Treat as new file with new path, same or new hash
- Record original filename at commit time only

MVP recommendation:

- Commit what exists at chosen moment; path history can come later.

### Same hash as last committed state

- Default = no-op
- Optional advanced override = `Commit anyway`

### Multiple dirty files in one folder

MVP recommendation:

- Offer one file at a time or one bundled state if product decides multi-file state is required.
- Do not silently guess grouping across unrelated files.

---

## 10. User-visible UX states

| UX state | Copy direction |
|---------|----------------|
| `unlinked` | `Choose a folder to connect to an Esi project.` |
| `linked_idle` | `Watching Pavilion` |
| `debouncing` | Hidden or subtle; no noisy popups |
| `ready_to_commit` | `Changes detected. Record a new state?` |
| `uploading` | `Uploading to Esi...` |
| `finishing` | `Saving to project memory...` |
| `synced` | `State recorded` |
| `offline` | `Offline. Changes will wait here until you're connected.` |
| `paused` | `Sync paused` |

---

## 11. Smoothness rules

1. Never commit on every autosave by default.
2. Keep the user in control of milestone commits.
3. Do not lose pending commit intent if network disappears.
4. Make `finish` idempotent so safe retries are possible.
5. Sync client and web client must create the same kind of state; only `source` changes.
6. If sync is paused, changes remain local and are not falsely shown as recorded.
7. Local UI should always distinguish:
   - `detected`
   - `queued`
   - `uploaded`
   - `recorded`

---

## 12. Relationship to lanes

Later, the sync client may support:

- default lane per linked folder
- separate watched folders for separate lanes
- folder `Rhino/` -> lane `model`
- folder `Deck/` -> lane `presentation`

MVP recommendation:

- one linked folder
- optional default lane
- do not require lane setup for sync to work

---

## 13. Summary

The sync client should not invent a new workflow. It should make the same project-memory system feel natural on desktop:

1. watch change
2. wait for stable save
3. confirm or auto-draft
4. start -> upload -> finish
5. mark state as recorded

If this is smooth, users can keep working in their normal apps while Esi quietly turns those moments into recoverable memory.

