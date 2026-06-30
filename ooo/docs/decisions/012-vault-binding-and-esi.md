# ADR-012: Vault Binding and Esi Relationship

**Status:** Accepted  
**Date:** 2026-06-10

## Context

OOO (Memory OS) and Esi (hosted platform) are built simultaneously. Esi consumes OOO via protocol; enterprises may use OOO without Esi. Testers need a clear **relationship moment** and a way to live-test MVP 1A on both paths without folder pairing as a prerequisite.

## Decision

### OOO owns capabilities; Esi wraps UX

| Capability (OOO) | Esi product surface |
|------------------|---------------------|
| Chronicle | Timeline |
| Jump | Time machine |
| Merge / Reconciliation | Merge room |

Enterprises license OOO modules and build their own UI. Esi is optional except when org policy requires Esi-managed hosting.

### Relationship is created on vault bind — not on folder pair

**Vault bind** happens when a host document links to a vault:

1. User runs connect (e.g. Rhino `OooConnect`) or Esi creates project and writes anchor.
2. System mints or reuses `project_id`.
3. System writes **vault anchor** (`.ooo/config.json` beside `.3dm` or equivalent).
4. Genesis + baseline; capture enabled.

Folder pairing (Esi Desktop watch folder) is **optional** file-transport. It must not gate live Rhino capture.

### Vault anchor (minimum fields)

```json
{
  "vault_id": "proj_…",
  "ooo_endpoint": "http://127.0.0.1:8080",
  "protocol": "1.0.0-mvp",
  "engine_profile_id": "OOO-ECHO-r1",
  "esi_project_url": "https://…/projects/…"
}
```

| Field | Required | Notes |
|-------|----------|-------|
| `vault_id` / `project_id` | Yes | Universal key across hosts |
| `ooo_endpoint` | Yes | Local MOS, Esi cloud, or enterprise VPC |
| `protocol` | Yes | Compatibility |
| `engine_profile_id` | Yes | See ADR-011 |
| `esi_project_url` | No | Present when Esi-hosted |

### Three attachment tiers

| Tier | Sign-in | Endpoint | Who |
|------|---------|----------|-----|
| **0 — Local MOS** | None | `localhost` | Enterprise, offline studio |
| **1 — Document bound** | Optional | Local or cloud | MVP 1A gate |
| **2 — Esi hosted** | Esi account | Esi cloud OOO | GSD default |
| **3 — Team sync** | Esi or enterprise SSO | Canonical server + ADR-005 | Step 4+ |

Esi sign-in **unlocks** Tier 2; it does **not** block Tier 0/1 unless org admin enables Esi-only policy.

### How Esi receives new engine builds

1. Ship **OOO Core** release.
2. Esi deploy updates hosted Core and **engine manifest** pins (e.g. `OOO-ECHO-r1` → `r2`).
3. Connectors read manifest; users may **switch profile** per ADR-011.
4. Chronicle for a vault continues; new records tag new profile when selected.

Esi does not fork the engine source tree — it **hosts and entitles** releases.

### Dual live-test rule

For each MVP sub-stage while Esi integration is in scope:

- **OOO check** — engine truth (records, replay, Land when enabled)
- **Esi check** — same `project_id` visible on web Timeline when `ooo_endpoint` is Esi cloud

If Esi check fails but OOO passes, fix integration — do not block engine work. If OOO fails, stop.

## Consequences

**Positive:**

- One mental model for GSD and enterprise.
- MVP 1A testable locally first, Esi mirror added without redesign.
- Clear separation for sales (MOS license vs Esi SaaS).

**Negative:**

- Esi must expose OOO record Chronicle, not only file `states`, for Rhino live capture parity.
- Vault anchor spec must stay in sync with Esi CLI (`packages/ooo-cli`).

## Related

- [Platform Model](../platform-model.md)
- [Esi adapter](../adapters/esi.md)
- [ADR-011: Selectable Engine Profiles](011-selectable-engine-profiles.md)
- [MVP 1A Live Test Prep](../mvp1a-live-test-prep.md)
