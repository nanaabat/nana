# OOO host models - Echo / ORWD / Mist / Inum + combos

Cursor-style switcher: search, versioned labels, pick Solo / Pair / Trio / All.

## Two version tracks

| Track | Example | When to bump |
|-------|---------|----------------|
| **OOO protocol / Core** | `1.0.0-mvp`, `OOO-ECHO-r1` | Engine wire, geometry, deploy pin |
| **Product model** | `Echo 1.5`, `ORWD 0.1` | Better training / product behavior |

Bump `PRODUCT_MODEL_VERSIONS` in `new/esi/lib/ooo/product-model-versions.ts` when a better Echo/ORWD/Mist/Inum model ships. Combos recompute labels automatically (`Echo 1.5 + ORWD 0.1`).

**Corpus:** never train on Core mesh/pool blobs - chronicle + descriptors + outcomes only.

## Combinations (15)

All non-empty subsets of `{echo, orwd, mist, inum}`:

- 4 Solo
- 6 Pair
- 4 Trio
- 1 All (`id: all`, usage caps)

Ids: `echo`, `orwd`, `mist`, `inum`, `echo_orwd`, `echo_mist`, …, `all`.

## Switcher UX

| Surface | How |
|---------|-----|
| Web | `/models` - Cursor-like dropdown (`HostModelSwitcher`) |
| Rhino | `OooSelectHostModel` after Connect |
| Session | `GET /api/ooo/session` → `host_models`, `versions`, `default_host_model_id` |

## Usage caps

- **All**: `DEFAULT_ALL_MODEL_USAGE_LIMIT`
- **Trio**: `DEFAULT_COMBO_USAGE_LIMIT`
- Solo / Pair: unlimited in beta

## Code

| Piece | Path |
|-------|------|
| Product versions | `lib/ooo/product-model-versions.ts` |
| Combos + caps | `lib/ooo/host-models.ts` |
| Capabilities | `lib/ooo/product-capabilities.ts` |
| Web UI | `components/models/HostModelSwitcher.tsx`, `HostModelsHub.tsx` |
| Rhino | `HostModelSelection.cs`, `OooSelectHostModel` |
