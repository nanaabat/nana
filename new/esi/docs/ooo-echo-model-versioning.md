# OOO Echo bundle (pillar pins)

**Echo** is a **named bundle** of engine pillars. **Revision and bump rules** (1 vs N modules, shared modules, other bundle names) live in **`docs/ooo-bundle-revisioning.md`** — read that first.

## Canonical id (current)

- **Bundle instance:** **`OOO-ECHO-r1`** (`bundle_code` `OOO-ECHO`, `bundle_revision` `1`).
- **Legacy alias:** `OOO-ECHO-v1` = same snapshot as **`OOO-ECHO-r1`** (prefer `-rN` going forward).

## Formula (human-readable; majors need not match across pillars)

```text
FS-v1 + COMMIT-v1 + MAP-v1 + PTR-v1 (+ MERGE-v1 optional)
```

| Short tag | OOO module ID (current pin) |
|-----------|-----------------------------|
| **FS-v1** | `OOO-FILE-1` |
| **COMMIT-v1** | `OOO-COMMIT-1` |
| **MAP-v1** | `OOO-MAP-1` |
| **PTR-v1** | `OOO-PTR-1` |
| **MERGE-v1** (optional) | `OOO-MERGE-1` |

**FS** = file/workspace pillar (same as **FILE** in `OOO-FILE-1`).

## Where this is recorded

| Location | Purpose |
|----------|---------|
| **Code** | `lib/ooo/echo-model.ts` |
| **HTTP** | `GET /api/ooo/engine-manifest` → `named_bundles[]` (and `echo_models[]`) |

Local CLI: `.ooo/config.json` — `bundle_id` / `bundle_code` / `bundle_revision` from `ooo init`.

## See also

- [`docs/ooo-bundle-revisioning.md`](ooo-bundle-revisioning.md) — **how `r` bumps** when 1, 2, or all pillars change  
- [`docs/ooo-bundle-matrix.md`](ooo-bundle-matrix.md) — Echo tier vs Moment / Trace
