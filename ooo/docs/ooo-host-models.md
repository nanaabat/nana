# OOO host models - Echo / ORWD / Mist / Inum + combos

OOO models switcher: search, versioned labels, Solo / Pair / Trio / All.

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

## Surfaces

| Surface | How |
|---------|-----|
| Web Studio | Time Machine **/** OOO models tabs |
| Web `/models` | OOO models card |
| Rhino History | **OOO model** dropdown (after Connect) |
| Rhino command | `OooSelectHostModel` |
| Session | `GET /api/ooo/session` → `host_models`, `versions` |

## ORWD vs Echo setup

Echo is **recommended** for warm chronicle memory, not required to install ORWD. First-time ORWD-alone users get cold-start suggest; add Echo later for warmer patterns.
