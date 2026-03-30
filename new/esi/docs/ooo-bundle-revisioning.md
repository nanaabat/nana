# OOO bundle revisioning (named bundles + module majors)

This doc defines **two version lines** that work together:

1. **Module majors** (`OOO-MAP-2`, `OOO-PTR-1`, …) — **independent** per pillar. Numbers **do not have to match** across pillars (MAP can be `2` while PTR stays `1`).
2. **Named bundle revision** (`OOO-ECHO-r7`, `OOO-MOMENT-r3`, …) — **one monotonic counter per bundle name**. It bumps whenever **that bundle’s published pins** change.

**Rule of thumb:** *Every change to what a named bundle actually ships (any module pin or membership) bumps that bundle’s **r** by +1 for that deploy — even if several modules changed at once.*

---

## 1) Naming

| Thing | Pattern | Example |
|-------|---------|---------|
| **Module contract** | `OOO-<PILLAR>-<major>` | `OOO-MAP-1`, `OOO-FILE-2` |
| **Short tag** (docs / formula) | `<PILLAR>-v<major>` aligned to module major | `MAP-v2` ↔ `OOO-MAP-2` |
| **Named bundle instance** | `OOO-<NAME>-r<revision>` | `OOO-ECHO-r12` |
| **Named bundle code** (no revision) | `OOO-<NAME>` | `OOO-ECHO` |

**Legacy:** `OOO-ECHO-v1` meant the first Echo snapshot; treat it as **`OOO-ECHO-r1`**. Prefer **`-rN`** for new work so **v** stays free for short tags like `MAP-v2`.

---

## 2) When does a **module** bump?

Bump **`OOO-<PILLAR>-<major>`** only on a **breaking** contract change (API shape, pointer rules, seal semantics, etc.). Patch-level fixes under the same guarantee stay on the same major.

Short tags in the bundle manifest (`MAP-v2`) should **track** the pinned module major for that pillar.

---

## 3) When does a **named bundle** (`OOO-ECHO-rN`) bump?

Bump **`bundle_revision` by +1** for that bundle code when **any** of the following is true for **that** bundle’s published manifest row:

- Any **`module_by_component`** value changes to a different `OOO-*-<major>`, **or**
- A pillar is **added** or **removed** from the required set, **or**
- **Optional** membership changes in a way that changes the **documented** Echo offer (e.g. MERGE moves from “not listed” to “optional” in the formula).

### 3.1) One module changes in a release

- Example: only `OOO-MAP-2` replaces `OOO-MAP-1` in Echo.  
- **Echo:** `r6 → r7` (one step).  
- **MAP** short tag: `MAP-v1 → MAP-v2`. Other short tags unchanged (PTR can still be `PTR-v1`).

### 3.2) Two (or four) modules change in the **same** release

- Example: MAP and PTR both bump in one deploy.  
- **Echo:** still **one** step: `r6 → r7` (not +2).  
- Release notes list **both** new module pins.

### 3.3) Two modules change in **two sequential** releases

- Release A: MAP bumps → Echo `r6 → r7`.  
- Release B: PTR bumps → Echo `r7 → r8`.  
- Total **two** bundle revisions, as expected.

### 3.4) “All pillars” bump in one release

- Still **one** Echo revision increment; manifest shows every new major.

### 3.5) Non-breaking code-only change

- No module major bump → **no** bundle revision bump (same `OOO-ECHO-r7` still describes the same contract).

---

## 4) Multiple **named** bundles (Echo vs Moment vs Trace)

Each name has **its own** revision counter:

- **`OOO-ECHO-r12`** and **`OOO-MOMENT-r4`** are unrelated numbers.

### 4.1) Shared module between bundles

If **`OOO-MAP-2`** ships and **both** Echo and Moment **adopt** the new pin in the same deploy:

- Bump **Echo** revision **if** Echo’s row changes.  
- Bump **Moment** revision **if** Moment’s row changes.  
- Often **both** bump in one release (same commit), each by +1.

If only Echo adopts MAP-2 and Moment stays on MAP-1:

- Only **Echo** revision bumps; Moment unchanged.

---

## 5) Where this lives in code

| Location | Content |
|----------|---------|
| `lib/ooo/module-ids.ts` | Union of known `OOO-*` module ids |
| `lib/ooo/echo-model.ts` | `OOO_ECHO_BUNDLE_CODE`, `OOO_ECHO_BUNDLE_REVISION`, pins + `buildOOOEchoBundleManifest()` |
| `lib/ooo/bundle-format.ts` | `formatOOOBundleRevisionId`, `parseOOOBundleRevisionId` |
| `GET /api/ooo/engine-manifest` | `named_bundles[]` (and `echo_models[]` mirror for compatibility) |

Future bundles (Moment, Trace): add `buildOOOMomentBundleManifest()` (or shared builder) and append to `named_bundles`.

---

## 6) Release checklist

1. [ ] Which **`OOO-*`** majors changed? Update `module-ids.ts` if new ids appear.  
2. [ ] For each **named bundle** row you changed: increment **`bundle_revision`** in code (e.g. `OOO_ECHO_BUNDLE_REVISION`).  
3. [ ] Update short tags / `module_by_component` so they match pinned majors.  
4. [ ] One release = **at most one** revision bump per named bundle (even if many modules moved).  
5. [ ] Changelog: module majors + new `OOO-<NAME>-rN` for each touched bundle.  
6. [ ] Enterprise / headless: point customers at the new **`id`** string (`OOO-ECHO-r8`).

---

## See also

- [`docs/ooo-pulse-codenames.md`](ooo-pulse-codenames.md) — **designer-facing pulse names** when specific pillars bump (Moment, Trace, Echo, Confluence, …)  
- [`docs/ooo-echo-model-versioning.md`](ooo-echo-model-versioning.md) — Echo pillar table + formula  
- [`docs/ooo-module-registry.md`](ooo-module-registry.md) — module semantics  
- [`docs/ooo-bundle-matrix.md`](ooo-bundle-matrix.md) — which modules each tier includes
