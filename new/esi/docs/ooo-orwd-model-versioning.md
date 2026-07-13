# OOO ORWD bundle (pillar pins)

**ORWD** is a **named bundle** paired with **Echo** on one vault. **Bundled with Echo** at beta — one subscription, ORWD lane on `/echo`. Revision and bump rules live in **`docs/ooo-bundle-revisioning.md`**.

## Canonical id (current)

- **Bundle instance:** **`OOO-ORWD-r0`** (`bundle_code` `OOO-ORWD`, `bundle_revision` `0`).
- **Pair formula:** **`OOO-ECHO-r1` + `OOO-ORWD-r0`** = design time machine (both directions).

## Formula (human-readable)

```text
ECHO-r1 + branch timelines + pattern-index
```

| Short tag | OOO module ID (current pin) |
|-----------|-----------------------------|
| **COMMIT-v1** | `OOO-COMMIT-1` (inherits from Echo) |
| **PTR-v1** | `OOO-PTR-1` (explore branch heads) |
| **pattern-index** | R&D — dev → esi-test when G2 passes |

ORWD **requires Echo memory** on the vault (`requires_echo: true`). Pattern intelligence reads **past + present** history Echo captured; ORWD travels **present → future**.

## Ship status

| Item | Status |
|------|--------|
| Bundle scaffold | `lib/ooo/forward-model.ts` ✓ |
| **Setup model** | `lib/ooo/orwd-setup-model.ts` ✓ — **separate from Echo Setup** |
| ORWD installer | `ORWDSetup-v*.cmd` via `/api/rhino/orwd/setup` ✓ |
| Ship manifest | `lib/ooo/forward-ship.ts` ✓ |
| Engine profile in session | **Not yet** — `OOO_ORWD_MVP_SHIP_ENABLED = false` until G2 |
| esi-test product surface | Step 2 on `/echo` — ORWD Setup wizard ✓ |

## Where this is recorded

| Location | Purpose |
|----------|---------|
| **Code** | `lib/ooo/forward-model.ts` · `lib/ooo/forward-ship.ts` |
| **Docs** | `ooo/docs/forward-mvp-sub-stages.md` |
| **HTTP** | `GET /api/ooo/engine-manifest` → `named_bundles[]` when shipped |

## See also

- [`docs/ooo-echo-model-versioning.md`](ooo-echo-model-versioning.md) — Echo bundle pins
- [`docs/ooo-orwd-setup-model.md`](ooo-orwd-setup-model.md) — ORWD Setup vs Echo Setup
