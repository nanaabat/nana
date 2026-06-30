# OOO Bundle Matrix (draft)

**Bundles** are **marketed presets**: named **model version names** (Moment, Echo, …) that map to a **set of OOO module majors** organizations are entitled to run. See [`docs/ooo-versioning-strategy.md`](ooo-versioning-strategy.md) for how codenames relate to “selectable models.”

Organizations can:

- Buy a **bundle** (e.g. Echo), or  
- Buy **individual modules** (e.g. only `OOO-MAP-1` + `OOO-FILE-1`) if UI and billing support it.

## 1) Module shorthand reference

| ID | Name |
|----|------|
| `OOO-COMMIT-1` | Immutable checkpoint engine |
| `OOO-MAP-1` | Folder scan + lane mapping + staged intent |
| `OOO-FILE-1` | Deterministic workspace paths |
| `OOO-SIDECAR-1` | Anchor / metadata sidecars |
| `OOO-PTR-1` | Lane heads + current build pointers |
| `OOO-EXPORT-1` | Manifest export API |
| `OOO-MERGE-1` | Merge room / integration (spec+) |

Full definitions: [`docs/ooo-module-registry.md`](ooo-module-registry.md).

## 2) Bundle rows (illustrative — tune before GA)

These tables are **product intent**, not a promise that every cell is shipped on day one.

### Tier: **Moment** (minimal storytelling)

| Module | Included |
|--------|----------|
| OOO-COMMIT-1 | Yes |
| OOO-MAP-1 | No (or preview-only) |
| OOO-FILE-1 | No |
| OOO-SIDECAR-1 | No |
| OOO-PTR-1 | Partial (e.g. `current` only; no separate lane heads) |
| OOO-EXPORT-1 | Optional |
| OOO-MERGE-1 | No |

**Narrative:** Single-lane / simple timeline; lowest module surface area.

---

### Tier: **Echo** (beta competition team — collaboration spine)

**Bundle id:** `OOO-ECHO-r1` (legacy `OOO-ECHO-v1`) — `FS-v1 + COMMIT-v1 + MAP-v1 + PTR-v1 (+ MERGE-v1 optional)`  
Bump policy: [`docs/ooo-bundle-revisioning.md`](ooo-bundle-revisioning.md); pillar table: [`docs/ooo-echo-model-versioning.md`](ooo-echo-model-versioning.md).

| Module | Included |
|--------|----------|
| OOO-COMMIT-1 | Yes |
| OOO-MAP-1 | Yes |
| OOO-FILE-1 | Yes |
| OOO-SIDECAR-1 | Yes (model-lane requirements as configured) |
| OOO-PTR-1 | Yes (lane heads + `current_build`) |
| OOO-EXPORT-1 | Yes |
| OOO-MERGE-1 | Roadmap / pilot (see Merge Room v1) |

**Narrative:** “Import messy folders → map → seal → deterministic restore + team knows latest per lane + optional publish.”

---

### Tier: **Trace** (audit-heavy orgs)

| Module | Included |
|--------|----------|
| OOO-COMMIT-1 | Yes |
| OOO-MAP-1 | Yes |
| OOO-FILE-1 | Yes |
| OOO-SIDECAR-1 | Yes (stricter validation) |
| OOO-PTR-1 | Yes |
| OOO-EXPORT-1 | Yes |
| OOO-MERGE-1 | Yes (when GA) |

**Narrative:** Same as Echo plus **stronger** approval/merge and export for compliance narratives.

---

### Tier: **Snapshot / Arc** (placeholders)

Reserved for future bundles (e.g. automation, multi-repo, enterprise IdP). **Arc** = longest narrative tier; do not confuse with OOO **Chronicle** (history log → Esi Timeline).

## 3) à la carte examples (enterprise)

| Org need | Suggested modules |
|----------|-------------------|
| “We only need import + mapping, we keep Git for history” | `OOO-MAP-1` (+ minimal `OOO-COMMIT-1` if staging still lives on platform) |
| “We need deterministic restore but not merge” | `OOO-COMMIT-1`, `OOO-FILE-1`, `OOO-EXPORT-1`, `OOO-PTR-1` |
| “We need merge room only” | `OOO-MERGE-1` + hard deps: `OOO-COMMIT-1`, `OOO-PTR-1` |

## 4) UI vs OOO bundle

- **Desktop/Web UI versions** (product semver) ship *experiences*.  
- **OOO bundle** gates *which module contracts* the backend honors for that tenant.  
- Same UI build can talk to different module entitlements (feature flags / license claims).

## 4.1) Selling modules **without** Esi Desktop / Web (engines-only)

Bundles and à la carte modules can be sold when the customer **only** consumes **HTTP APIs** (or server-side SDKs) from their own software. That does **not** remove the need for a polished product — it shifts the product to:

- the **API contract**, **errors**, **entitlements**, and **operator/admin** surfaces (see [`docs/ooo-module-registry.md` §5 — Engines-only / headless distribution](ooo-module-registry.md)).

**Deal checklist (attach to enterprise order):**

1. List **exact module IDs + majors** (e.g. `OOO-COMMIT-1`, `OOO-EXPORT-1`) — not only the bundle nickname.  
2. Attach or link **OpenAPI** (or equivalent) revision pinned to contract.  
3. Define **sandbox** access and **production** rollout.  
4. Define **SLA + support boundary** (API vs integrator client bugs).  
5. Confirm **migration notice** for MAJOR bumps on any licensed module.

Skipping (1)–(5) early usually **increases** support load and disputes; treat headless SKUs as **API products**, not “backend only, figure it out.”

## 5) Next steps

1. Encode bundle → module list in billing / feature-flag config (out of scope for this doc).  
2. Surface **enabled module majors** in admin or “About” for enterprise support.  
3. Keep this matrix in sync when a module GA date slips (don’t over-promise Echo = MERGE until ready).  
4. Publish and maintain **OpenAPI + error catalog** as headless revenue grows (see module registry §5). Draft: [`docs/openapi/esi-ooo-v1.yaml`](openapi/esi-ooo-v1.yaml).
