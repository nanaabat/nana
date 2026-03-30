# OOO pulse codenames (designers meet the bump)

**Machine truth** stays **`OOO-<PILLAR>-<major>`** and **`OOO-ECHO-rN`** — systems and contracts use those.

**Pulse names** are the **friendly layer**: when something bumps, people see a **word they can love** plus the **numbers** (majors, bundle revision). Same idea as weather names: memorable, not a second source of truth.

---

## 1) Chronicle vs pulse names (don’t collide)

| Term | Meaning |
|------|---------|
| **Chronicle** (product language) | **History / timeline** in the app — user-facing OOO vocabulary. **Not** a pulse codename here. |
| **Confluence** (pulse) | **MAP + MERGE** pillars bumped together — streams meeting. Avoids stealing “Chronicle” from the UI. |

If you prefer another word later (e.g. **Harmony**, **Union**), change **`resolveOOOPulseCodename`** in `lib/ooo/pulse-codename.ts` and this table — keep **one** place in code.

---

## 2) Echo pillars (short tags ↔ modules)

| Short | Module ID |
|-------|-----------|
| FS-v1 | `OOO-FILE-1` |
| COMMIT-v1 | `OOO-COMMIT-1` |
| MAP-v1 | `OOO-MAP-1` |
| PTR-v1 | `OOO-PTR-1` |
| MERGE-v1 | `OOO-MERGE-1` (optional in Echo) |

---

## 3) Anchor pulses (named combinations)

These are the **stories** we want designers to recognize. Resolver uses **most specific match first** (`lib/ooo/pulse-codename.ts`).

| Pulse codename | Pillars that bumped (exact set) | Designer vibe |
|----------------|----------------------------------|---------------|
| **Echo** | FS + COMMIT + MAP + PTR + MERGE | Full orchestra — everything in the Echo stack moved together. |
| **Echo Core** | FS + COMMIT + MAP + PTR | Full spine **without** merge room this round. |
| **Confluence** | MAP + MERGE only | Lanes meet decisions — mapping + merge room. |
| **Trace** | FS + COMMIT + MAP | You can **trace** files from disk → lane → seal. |
| **Snapshot** | FS + COMMIT + PTR | Files + commits + **what’s current** — frozen moment. |
| **Moment** | FS + COMMIT only | Smallest beat — save + checkpoint. |

**Note:** **Trace** here is a **pulse** (what bumped). **Trace** as a **product tier** in [`docs/ooo-bundle-matrix.md`](ooo-bundle-matrix.md) is a **SKU** (what you buy). Same word, two layers: *Trace pulse* vs *Trace tier*.

---

## 4) Singles (one pillar bumped)

| Pulse | Pillar | Vibe |
|-------|--------|------|
| **Canvas** | FS | Workspace / paths / layout |
| **Spark** | COMMIT | New checkpoint contract |
| **Atlas** | MAP | Folder scan & lanes |
| **Beacon** | PTR | Lane heads & current build |
| **Salon** | MERGE | Merge room |

---

## 5) Other pairs / triples (sample anchors)

| Pulse | Pillars | Vibe |
|-------|---------|------|
| **Meridian** | MAP + PTR | Lanes + “what’s live” |
| **Plot** | FS + MAP | Layout meets lanes |
| **Thread** | COMMIT + MAP | Intent before seal |
| **Harbor** | PTR + MERGE | Dock current + decisions |
| **Confluence+** | MAP + MERGE + ≥1 other | Integration wave, not only two pillars |

If we ever add a **sixth** pillar, some combos may fall back to **Polyphony** until anchors are extended.

---

## 6) All non-empty subsets (31) — full map

Five pillars (FS, COMMIT, MAP, PTR, MERGE) → **31** non-empty subsets. **`resolveOOOPulseCodename`** in `lib/ooo/pulse-codename.ts` assigns a **named pulse** to each (v1 — no dead ends).

| Bumped pillars | Pulse |
|----------------|-------|
| fs | Canvas |
| commit | Spark |
| fs+commit | Moment |
| map | Atlas |
| fs+map | Plot |
| commit+map | Thread |
| fs+commit+map | Trace |
| ptr | Beacon |
| fs+ptr | Frame |
| commit+ptr | Signal |
| fs+commit+ptr | Snapshot |
| map+ptr | Meridian |
| fs+map+ptr | Lattice |
| commit+map+ptr | Weave |
| fs+commit+map+ptr | Echo Core |
| merge | Salon |
| fs+merge | Pier |
| commit+merge | Treaty |
| fs+commit+merge | Covenant |
| map+merge | Confluence |
| ptr+merge | Harbor |
| fs+map+merge | Confluence+ |
| commit+map+merge | Confluence+ |
| fs+commit+map+merge | Confluence+ |
| fs+merge+ptr | Dock |
| commit+merge+ptr | Summit |
| fs+commit+merge+ptr | Quarter |
| map+merge+ptr | Confluence+ |
| fs+map+merge+ptr | Confluence+ |
| commit+map+merge+ptr | Confluence+ |
| fs+commit+map+merge+ptr | Echo |

You don’t need to memorize the table — **numbers** (`OOO-<PILLAR>-<major>`) stay canonical; the pulse is **hint + emotion**.

---

## 7) How this pairs with bundle revision (`OOO-ECHO-rN`)

- **`r` bumps** whenever **any** pin in the named bundle changes (see [`docs/ooo-bundle-revisioning.md`](ooo-bundle-revisioning.md)).
- **Pulse codename** describes **which pillars moved** this deploy (subset of FS/COMMIT/MAP/PTR/MERGE).

**Example:** Echo goes **`r6 → r7`** and the pulse is **Atlas** → designers know **MAP** drove the story even before reading semver.

---

## 8) Where it’s implemented

| Location | Role |
|----------|------|
| `lib/ooo/pulse-codename.ts` | `resolveOOOPulseCodename(Set)` |
| `lib/ooo/release-pulse.ts` | **`OOO_RELEASE_BUMPED_PILLARS`** — edit per deploy; drives API + desktop |
| `GET /api/ooo/engine-manifest` | **`release_pulse`**, **`bumped_pillars`**, plus `named_bundles` |
| **Esi Desktop** status bar | Fetches manifest (no auth); shows `Pulse <name> · <bundle id>` + tooltip |

Each release: trim **`OOO_RELEASE_BUMPED_PILLARS`** to the pillars that actually had a **major** bump (or `[]` for patch-only).

---

## See also

- [`docs/ooo-bundle-revisioning.md`](ooo-bundle-revisioning.md) — `r` and module majors  
- [`docs/ooo-echo-model-versioning.md`](ooo-echo-model-versioning.md) — Echo pillar table  
- [`docs/ooo-vocabulary.md`](ooo-vocabulary.md) — Vault, **Chronicle** (history), Jump
