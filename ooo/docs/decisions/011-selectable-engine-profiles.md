# ADR-011: Selectable Engine Profiles

**Status:** Accepted  
**Date:** 2026-06-10

## Context

OOO ships as a **Memory OS** with Chronicle, Jump, Merge, and other capabilities. Implementations improve over time — better merge planners, faster replay, refined Jump UX policies. Users and enterprises must be able to **choose which engine behavior they run**, including keeping an older merge or Jump implementation while trying a new one.

This is analogous to selecting a model or runtime profile, not to overwriting history.

Esi wraps OOO and exposes default engine choices. Enterprises that skip Esi get the same selection via their own UI or config.

## Decision

**Users can switch engine profiles.** The Chronicle remains one append-only log; engine selection controls **which implementation interprets and acts on** that log.

### Engine profile

An **engine profile** is a pinned, versioned stack:

```
engine_profile_id   e.g. OOO-ECHO-r7
module_pins         e.g. COMMIT-1, PTR-1, MERGE-1, MERGE-2 (entitlements)
protocol            e.g. 1.0.0-mvp
ooo_endpoint        where Core runs (local, Esi cloud, enterprise VPC)
```

Profiles are advertised via `GET /api/ooo/engine-manifest` (Esi) or local config (enterprise).

### What switching means

| User action | Engine profile affects | Chronicle |
|-------------|------------------------|-----------|
| **Capture** (submit_record) | Which modules validate and store the record | New row appended; tagged with profile at submit |
| **Jump** (pull_configuration) | Replay algorithm, checkpoint cache, export path | Reads existing records; no deletion |
| **Merge** (reconcile) | Conflict envelope + integration planner | Produces **new** integration record; sources preserved |
| **View history** | Labels, grouping, filters | Same records |

Switching profile **does not** replace or truncate the Chronicle. It changes **active runtime behavior** for the next operation (and optionally which engine replays a given record).

### Per-record provenance

Each record carries (or references):

- `engine_profile_id` at submit time
- `module_pins` used for that submit

Jump on an old record may use:

- **Same profile that wrote it** (default — exact reproduction), or
- **User-selected profile** when backward-compatible (explicit opt-in; UI warns if semantics differ)

Merge always requires an **explicit profile choice** when multiple merge modules are entitled (e.g. `OOO-MERGE-1` vs `OOO-MERGE-2`).

### Product surfaces

| Surface | Engine selection |
|---------|------------------|
| **Esi** | Bundle dropdown (Echo / Moment / …), org entitlements, merge-room engine picker |
| **Enterprise MOS** | Config file, admin console, connector env |
| **Rhino connector** | Reads vault anchor + manifest; optional in-panel override for merge/Jump policy |

Esi **does not** own the engine. Esi **hosts, entitles, and skins** profile selection.

### Named bundles vs module majors

- **Module major** (`OOO-MERGE-2`) — breaking behavior contract for one pillar.
- **Named bundle revision** (`OOO-ECHO-r7`) — marketed preset that pins a set of module majors; bumps when any pin changes.

Users may switch:

- **Bundle** (Echo → Trace) when entitled — changes default pins for new work.
- **Single pillar** (Merge v1 → Merge v2) when entitled — old merge remains available for records that need it.

## Consequences

**Positive:**

- Teams can adopt improved Jump/Merge without losing trust in old behavior.
- Enterprises can standardize on a pinned profile (`OOO-ECHO-r5`) while Esi cloud runs `r7` for other tenants.
- Matches “switch models” mental model without last-write-wins on geometry memory.

**Negative:**

- Core must keep replay compatibility for entitled older module majors on the same protocol major.
- UX must explain profile vs moment-in-history (Jump) to avoid confusion.
- Test matrix grows: profile × sub-stage (mitigated by pinning one profile for MVP 1A).

## MVP 1A scope

MVP 1A tests **one pinned profile** (`OOO-ECHO-r1`, protocol `1.0.0-mvp`, local endpoint). Engine switching UI is **not** required for 1A pass. Profile tagging on submit is **recommended** so later switching is testable.

Do not block 1A on multi-profile UI. Do block 1A on append-only Chronicle + spatial capture under the pinned profile.

## Alternatives considered

| Alternative | Rejected because |
|-------------|------------------|
| Single global engine version only | Blocks preference for old merge/Jump; forces big-bang upgrades |
| Switch engine by replacing project log | Violates append-only memory |
| Profile switch = new project | Loses unified Chronicle across explorations |

## Related

- [ADR-008: Deployment Modes](008-deployment-modes.md)
- [ADR-009: Open vs Licensed Boundary](009-open-vs-licensed-boundary.md)
- [ADR-012: Vault Binding and Esi Relationship](012-vault-binding-and-esi.md)
- [MVP 1A Live Test Prep](../mvp1a-live-test-prep.md)
- Esi: `docs/ooo-bundle-revisioning.md`, `lib/ooo/echo-model.ts`
