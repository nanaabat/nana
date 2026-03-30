# OOO Module Registry (draft)

Organizations can license **capability modules** independently of the **desktop/web UI** and independently of bundled **model version names** (Moment, Echo, Trace, …). This file is the canonical list of sellable engines.

**Machine-readable registry:** `GET /api/ooo/engine-manifest` returns JSON derived from `lib/ooo/module-ids.ts` and `lib/ooo/echo-model.ts`, including **`named_bundles[]`** (and `echo_models[]` for compatibility). Each named bundle uses **`OOO-<NAME>-r<revision>`**; module majors inside the bundle are independent (`MAP-v2` can pair with `PTR-v1`).

## 0) Named bundle revision vs module majors

- **Module:** `OOO-<PILLAR>-<major>` — bumps only on breaking contract changes; majors **need not match** across pillars.  
- **Named bundle (e.g. Echo):** **`OOO-ECHO-rN`** — **monotonic revision per bundle name**; bumps **+1** whenever **any** pin or membership for that bundle changes (one release = one step even if four modules moved).

Echo’s current pins (example): **`OOO-ECHO-r1`** — `FS-v1 + COMMIT-v1 + MAP-v1 + PTR-v1 (+ MERGE-v1 optional)`. Legacy alias: `OOO-ECHO-v1` = `OOO-ECHO-r1`.

Full rules (1 vs N modules, shared modules across Echo/Moment): [`docs/ooo-bundle-revisioning.md`](ooo-bundle-revisioning.md).  
Echo pillar table: [`docs/ooo-echo-model-versioning.md`](ooo-echo-model-versioning.md).  
Designer **pulse** names when specific pillars bump: [`docs/ooo-pulse-codenames.md`](ooo-pulse-codenames.md).

## 1) Three namespaces (do not mix)

| Namespace | What it versions | Example |
|-----------|------------------|---------|
| **Product UI** | Desktop shell, web app layout, flows | `esi-desktop-ui`, `esi-web-app` (semver in product; not OOO modules) |
| **OOO module** | A licensable behavior contract (API + data rules) | `OOO-FILE-1` |
| **OOO bundle (model version name)** | A *preset stack* of modules we market together | Echo (see [`docs/ooo-bundle-matrix.md`](ooo-bundle-matrix.md)) |

A customer might run **Echo UI** but only buy **OOO-MAP-1 + OOO-FILE-1** if their contract excludes merge.

## 2) Module ID format

`OOO-<SHORT>-<MAJOR>`  
- **SHORT**: stable abbreviation (FS, PTR, MAP, …).  
- **MAJOR**: breaking contract bump (schema or behavior guarantee).

Minor improvements stay in docs/changelogs until a breaking bump.

## 3) Registered modules (v0)

### OOO-FILE-1 — Deterministic file layout & naming

**Purpose:** After restore or import, materialize paths from **metadata/manifest**, not from arbitrary source tool names.

**Scope:**

- Canonical path pattern (example):  
  `workspace/<project>/<state>/<lane>/primary.<ext>`, optional `preview.<ext>`, `sidecars/*.json`
- Slug rules for project segment
- Collision policy (suffix / ordering)

**Depends on:** OOO-COMMIT-1 (needs immutable `state_id` and lane)

**Implementation touchpoints (current codebase):**  
`lib/import/workspace-layout.ts`, `app/api/states/[id]/restore-to-workspace/route.ts` (plan output)

---

### OOO-SIDECAR-1 — Anchor & metadata sidecars

**Purpose:** Stable CAD/design anchoring so restores stay consistent across tools.

**Scope:**

- Required/optional fields per lane (e.g. model lane: `units`, `bbox`, `transformSignature`, `viewLabels`)
- Validation rules before seal or before “gold” publish

**Depends on:** OOO-MAP-1 (lane assignment), OOO-FILE-1 (where sidecars land)

**Implementation touchpoints:**  
`lib/import/anchor-sidecar.ts`

---

### OOO-COMMIT-1 — Immutable state / checkpoint engine

**Purpose:** Append-only checkpoints; no in-place mutation of historical states.

**Scope:**

- State creation, lineage fields, artifact roles (`primary`, `preview` extension path for multi-artifact)
- Storage + DB invariants

**Depends on:** (none for MVP; product DB)

**Implementation touchpoints:**  
`lib/db/states.ts`, `app/api/projects/[id]/states/route.ts`

---

### OOO-MAP-1 — Folder scan & lane mapping

**Purpose:** Scan a folder; propose **lane** (`model`, `drawings`, `presentation`, `other`) from heuristics + optional sidecar hints.

**Scope:**

- Extension + filename hint scoring, confidence, tie → `other` + warn
- Staging **CommitIntent** (not sealed) with preview

**Depends on:** OOO-COMMIT-1 (for seal step product-side)

**Implementation touchpoints:**  
`lib/import/lane-mapping.ts`, `app/api/projects/[id]/import/stage/route.ts`, desktop import wizard in `new/desktop/src/renderer/renderer.js`

---

### OOO-PTR-1 — Pointers: lane heads + current build

**Purpose:** Separate “latest per discipline” from “what the whole team should treat as current.”

**Scope:**

- `lane_head_*` per lane (most recent sealed state that touched that lane, product-defined)
- `current_build` (single global pointer for team-wide default)
- Rules: e.g. seal updates lane heads; **publish** toggles `current_build` only when customer opts in

**Depends on:** OOO-COMMIT-1

**Implementation touchpoints:**  
`lib/db/import-intents.ts`, `project_refs` migration, `app/api/projects/[id]/import/seal/route.ts`, `app/api/states/[id]/export-manifest/route.ts`

---

### OOO-MERGE-1 — Merge room / integration checkpoint (planned)

**Purpose:** Human-reviewed convergence, conflict envelope, approval trail.

**Scope:** As in [`docs/ooo-merge-room-v1.md`](ooo-merge-room-v1.md) and rules ledger.

**Depends on:** OOO-COMMIT-1, OOO-PTR-1

**Status:** Spec-first; not fully shipped in same pass as MAP/FILE.

---

### OOO-EXPORT-1 — Manifest & download contract

**Purpose:** Read a checkpoint and emit a **portable manifest** (URLs, roles, pointers) for clients (desktop restore, integrations).

**Scope:**

- `export-manifest` response shape
- Alignment with OOO-FILE-1 target paths

**Depends on:** OOO-COMMIT-1, OOO-PTR-1

**Implementation touchpoints:**  
`app/api/states/[id]/export-manifest/route.ts`

## 4) Compatibility matrix (draft)

| Consumer → | FILE-1 | SIDECAR-1 | MAP-1 | PTR-1 | COMMIT-1 |
|------------|--------|-----------|-------|-------|----------|
| MAP-1      | —      | optional  | —     | needs seal path | required |
| FILE-1     | —      | optional  | —     | optional | required |
| PTR-1      | —      | —         | —     | —     | required |
| MERGE-1    | useful | useful    | useful | required | required |

## 5) Engines-only / headless distribution (plan from day one)

Organizations can license **OOO modules without Esi Desktop or Esi Web** as the primary UX. The buyer integrates via **their** clients (internal tools, Rhino scripts, partner portals, etc.). That is valid commercially — but **support and liability follow the API surface**, not our designer UI.

Treat headless deals as **first-class** in product planning, not an afterthought. Minimum bar for any engines-only tier:

| Obligation | Why |
|------------|-----|
| **Stable HTTP contract** | Publish and version OpenAPI (or equivalent) per module family; document request/response for each route customers rely on. |
| **Machine-readable errors** | Stable `code`, HTTP status, optional `module` / `module_major`, and human `message`. Clients must not parse free-text alone. |
| **Entitlements in responses** | Where relevant, APIs or `/api/me`-style profile should expose **enabled module majors** so integrators can branch without guessing. |
| **Sandbox + test tenants** | Separate environment (or flagged tenant) with fixture data so integrators don’t hammer production or open security holes. |
| **Migration / deprecation policy** | How `OOO-*-MAJOR` bumps are announced; minimum notice; coexistence window if applicable. |
| **Rate limits & quotas** | Documented defaults; enterprise overrides in contract. |
| **Observability hooks** | Correlation IDs, structured logs on your side; guidance for passing `X-Request-Id` (or similar) from integrators. |
| **SLA / support annex** | Without our UI, **more** integration friction hits support. Contracts should scope: severity levels, response times, and what is in-scope (API) vs out-of-scope (their UI bugs). |
| **Minimal operator surface** | Even engines-only orgs need **somewhere** to manage tenants, keys, billing, and entitlement visibility (can be a thin admin app or documented CLI + backend-only for v0). |

**Risk we accept by design:** engines-only customers pay for **capabilities**, not our opinionated workflow. We **must not** hide behavioral complexity behind undocumented APIs, or support cost and churn will dominate.

**UI tie-in (when they *do* use Esi UI):** the same entitlement payload drives feature flags in desktop/web. Engine logic stays server-side; UI only reflects what the tenant is allowed to call.

**Draft OpenAPI (v0 subset):** [`docs/openapi/esi-ooo-v1.yaml`](openapi/esi-ooo-v1.yaml)

## 6) Sales / legal note

- **Module ID** should appear in order forms and data-processing appendices.
- **Bundle name** (Echo, …) maps to a row in [`docs/ooo-bundle-matrix.md`](ooo-bundle-matrix.md); it is not a substitute for listing enabled module IDs in enterprise deals.
- **headless / engines-only** SKUs should reference this section’s obligations (API spec, errors, sandbox, SLA annex) so expectations are explicit at signature.

## 7) Change process

- New module: add row here + row in bundle matrix + entry in `docs/ooo-rules-ledger.md` if invariants change.
- Bump MAJOR when response JSON or pointer semantics break existing clients.
