# Esi MVP+ â€” Multi-device divergence and conflict policy

**Status:** Planning only.  
**Purpose:** Define what happens when multiple devices, web commits, or parallel desktop changes create divergent project states, and how Esi should preserve history without pretending to merge creative binaries automatically.

**Related:** `esi-mvp-sync-client-state-machine.md`, `esi-mvp-folder-linked-commits-and-manifest-versioning.md`, `esi-mvp-lanes-tags-lineage-data-model.md`, `esi-mvp-project-timeline-security-and-sync.md`.

---

## 1. Goal

When two machines or two workflows diverge, Esi should:

- preserve both histories
- avoid silent overwrite
- avoid fake â€œmergeâ€ behavior
- keep the timeline honest

This is especially important for creative binaries where automatic merge is usually unrealistic.

---

## 2. Core rule

**Every successful commit becomes a new state.**

That means:

- no commit should erase another valid commit
- divergence should become visible history, not hidden loss

---

## 3. Common divergence cases

### Case A â€” two devices commit different changes

- Laptop commits at 10:00
- Studio PC commits at 10:03

Result:

- both states remain
- newest successful finish becomes `current`
- earlier commit remains in history

### Case B â€” desktop and web both commit

- user uploads from web
- later desktop commits from linked folder

Result:

- both states remain
- timeline order is by state creation time

### Case C â€” one device worked offline

- local changes queued
- another device commits newer state meanwhile
- offline device reconnects later

Result:

- queued state should still be allowed as a new append-only state
- it should not overwrite the newer state

---

## 4. MVP policy

### Recommended policy

- **append-only history**
- **last successful finish becomes current**
- **no auto-merge**
- **lineage hint or lane assignment later if needed**

This is the safest policy for creative work.

---

## 5. Conflict detection levels

Not every divergence needs the same treatment.

### Level 1 â€” harmless parallel history

- state A and state B both exist
- no blocking needed

MVP default.

### Level 2 â€” stale-base warning

- device commits from an older parent state than current

Behavior:

- allow commit
- mark it as based on stale parent
- optionally warn the user

### Level 3 â€” restore/overwrite danger

- user tries to restore old state into linked folder with newer local changes present

Behavior:

- hard warning
- require explicit choice

---

## 6. Parent-state rule

If available, desktop and web clients should attach:

- `parent_state_id`

This allows the server or timeline to know:

- what state the user/devices believed they were continuing from

That gives us divergence visibility without needing true branch graphs immediately.

---

## 7. Timeline behavior under divergence

MVP timeline should stay simple:

- one ordered list
- newest first
- optional lineage hint

If state B was created from older state A while newer state C also exists, timeline can later show:

- `Continues from state A`
- while state C remains above it if newer

No graph is required in MVP.

---

## 8. Restore and conflict safety

Restore is where divergence becomes dangerous.

Rules:

- never overwrite local folder silently
- if local working tree differs from chosen restore state, show warning
- allow:
  - restore as copy
  - backup then restore
  - cancel

This prevents â€œI lost my latest work because I restored an old state from another machine.â€

---

## 9. Lane interaction

Divergence does not always mean conflict.

Sometimes it is just:

- model lane moved on one device
- presentation lane moved on another

So later, lanes can help explain divergence:

- `model`
- `drawings`
- `presentation`

But lanes should not be required to preserve history safely.

---

## 10. Summary

The correct MVP+ conflict rule is:

- do not merge creative binaries automatically
- do not overwrite existing valid states
- keep both states
- move `current` to the newest successful commit
- expose lineage or stale-base context later

That makes multi-device work safe and honest, even before full branching exists.

