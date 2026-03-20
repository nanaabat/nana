# Esi MVP â€” Web commit UI state machine (planning)

**Status:** Planning only.  
**Purpose:** Define the browser UI states, transitions, recovery paths, and smoothness rules for turning an empty project into recorded memory through the **Create commit** flow.

**Related:** `esi-mvp-workflows-and-algorithms-detailed-plan.md`, `esi-mvp-project-timeline-security-and-sync.md`, `esi-mvp-technical-spec.md` Â§6.2, `esi-desktop-learnings-last-2-days.md`.

---

## 1. Goal

The web UI should make one action feel obvious:

> "I made a change on my computer. Now I want to record that moment into this project's memory."

That means the UI should always guide the user from:

`empty project` -> `pick file` -> `describe change` -> `upload` -> `finish` -> `see new state in timeline`

---

## 2. Primary screens and entry states

| Context | UI state | What user should feel |
|--------|----------|------------------------|
| New project, no states | Empty project state | "This is waiting for my first recorded version." |
| Existing project, has states | Timeline state | "I can add another commit anytime." |
| Commit action opened | Commit modal / sheet | "I am recording a new state." |

**Default CTA rules**

- If `state_count = 0` -> primary CTA = **Add first commit**
- If `state_count > 0` -> primary CTA = **Create commit**
- Keep one main CTA only; advanced actions stay secondary.

---

## 3. Web commit state machine

```text
[idle]
  -> [file_select]
  -> [metadata_ready]
  -> [starting]
  -> [uploading]
  -> [finishing]
  -> [success]
  -> [timeline_updated]

Error branches:
[starting]  -> [error_start]
[uploading] -> [error_upload]
[finishing] -> [error_finish]
```

### State meanings

| State | Meaning |
|------|---------|
| `idle` | Project page visible; no commit UI open. |
| `file_select` | User is choosing file(s) and optional lane/tag. |
| `metadata_ready` | File accepted; message and options valid; submit enabled. |
| `starting` | Client is calling `POST /api/state/start`. |
| `uploading` | File bytes are moving to storage via signed URL. |
| `finishing` | Client is calling `POST /api/state/finish`. |
| `success` | Server accepted new state; toast or inline confirmation. |
| `timeline_updated` | New state is visible and focused in timeline. |
| `error_start` | Validation / ownership / size / whitelist / plan issue. |
| `error_upload` | Network or storage transfer problem. |
| `error_finish` | Upload may exist, but finalization failed; retry needed. |

---

## 4. Transition table

| From | Event | To | Notes |
|------|-------|----|------|
| `idle` | Click commit CTA | `file_select` | Open modal or drawer. |
| `file_select` | Valid file chosen | `metadata_ready` | Show filename, size, type. |
| `metadata_ready` | Submit | `starting` | Disable close only if needed. |
| `starting` | `start` success | `uploading` | Begin PUT immediately. |
| `starting` | `start` fail | `error_start` | Show actionable reason. |
| `uploading` | PUT success | `finishing` | No duplicate PUT on double-click. |
| `uploading` | PUT fail | `error_upload` | Offer retry. |
| `finishing` | finish success | `success` | Close modal after acknowledgement or immediately. |
| `finishing` | finish fail | `error_finish` | Retry finish must be idempotent. |
| `success` | refetch timeline complete | `timeline_updated` | Scroll/focus new state. |
| `error_*` | user retry | prior step | Retry only that failed step. |
| any open state | user cancel before submit | `idle` | Safe close. |

---

## 5. Recommended modal structure

### Step 1 â€” Choose what to record

Fields:

- File picker / drag-drop
- Optional lane/tag
- Optional note explaining supported types

Validation:

- Reject unsupported file types early
- Reject size over plan limit early if determinable client-side
- Reject obviously temporary files (`Autosave`, `.tmp`) early

### Step 2 â€” Describe the moment

Fields:

- Commit message
- Optional source context later (`from model`, `presentation update`, etc.)

Rules:

- Message required for `commit`
- Keep happy path short: one text area, no long form

### Step 3 â€” Progress

Progress sub-states:

- `Preparing commit...`
- `Uploading file...`
- `Saving to timeline...`

User should never wonder whether the system is frozen.

---

## 6. Empty-state design rules

When a project has no memory yet, show:

1. A short explanation: the project exists, but nothing has been recorded yet.
2. One strong CTA: **Add first commit**
3. One short sentence connecting disk to memory:
   - "Work on your desktop, then record a state here."

Avoid:

- Multiple competing CTAs
- Dense technical copy
- Upload UI always visible inline if it overwhelms the empty page

---

## 7. Success behavior

After a successful commit:

1. Close modal or collapse progress panel.
2. Show success toast or inline success strip.
3. Refetch timeline from server.
4. Focus or scroll to the new state.
5. Update counts/activity indicators.

Preferred copy:

- `Commit saved`
- `This version is now part of the project's memory.`

---

## 8. Error behavior

### `error_start`

Typical causes:

- Not authenticated
- Not owner
- Invalid file type
- File too large
- Project over plan limit

UX:

- Keep form values intact
- Show exact reason
- Allow immediate correction

### `error_upload`

Typical causes:

- Network drop
- Expired signed URL
- Storage error

UX:

- Keep state context alive
- Prefer **Retry upload**
- If URL expired, restart from `start`

### `error_finish`

Typical causes:

- API timeout after upload
- Server verification issue

UX:

- Message should say: upload may have succeeded; final save needs confirmation
- Primary CTA = **Retry finish**
- Avoid encouraging re-upload first

---

## 9. Smoothness rules

1. Do not show a finished state in timeline before `finish` succeeds.
2. Retry paths should be **step-local**:
   - start fails -> retry start
   - upload fails -> retry upload
   - finish fails -> retry finish
3. Preserve user-entered message on all recoverable errors.
4. Only one commit submit action can run at a time.
5. On close during upload, confirm intent:
   - `Upload in progress. Leave and discard this attempt?`
6. If a partial/orphan state exists, hide it from normal timeline or label it clearly.

---

## 10. Optional UI metadata for later

Not required for first ship, but the state machine should leave room for:

- lane/tag selector (`model`, `2d`, `presentation`, `other`)
- parent state / derived-from reference
- preview export indicator
- multiple files per state

These should remain optional so the MVP flow stays fast.

---

## 11. Summary

The web UI state machine should feel like a short recording ritual:

1. pick file
2. explain change
3. watch progress
4. see state appear in memory

If this flow is smooth, project initialization stops feeling empty because the next action becomes obvious and reliable.

