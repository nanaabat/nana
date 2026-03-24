# OOO Rules Ledger

Canonical running record of OOO rules, invariants, and policy decisions.

Use this as the single source of truth when strategy docs, architecture docs, and implementation details evolve.

## Rule format
- **Rule ID**: stable identifier (`OOO-RULE-###`)
- **Statement**: one-sentence rule
- **Type**: invariant | algorithm | policy | rollout
- **Status**: active | proposed | superseded
- **Source**: where it is currently described in detail

---

## Active rules

### OOO-RULE-001
- **Statement**: Checkpoint payloads are immutable after commit; no in-place mutation of state content.
- **Type**: invariant
- **Status**: active
- **Source**: `docs/ooo-2d3d-data-structures-algorithms-plan.md` (Immutability Invariants)

### OOO-RULE-002
- **Statement**: History is append-only; new work appends new checkpoints rather than rewriting old checkpoints.
- **Type**: invariant
- **Status**: active
- **Source**: `docs/ooo-2d3d-data-structures-algorithms-plan.md`

### OOO-RULE-003
- **Statement**: Every non-root checkpoint must have causal lineage to prior state(s); MVP uses single parent pointer.
- **Type**: invariant
- **Status**: active
- **Source**: `docs/ooo-2d3d-data-structures-algorithms-plan.md`

### OOO-RULE-004
- **Statement**: Restore must resolve exact primary artifact bytes for the selected checkpoint.
- **Type**: invariant
- **Status**: active
- **Source**: `docs/ooo-2d3d-data-structures-algorithms-plan.md`

### OOO-RULE-005
- **Statement**: Divergence must preserve both valid checkpoints; no silent overwrite.
- **Type**: policy
- **Status**: active
- **Source**: `docs/ooo-2d3d-data-structures-algorithms-plan.md`; `docs/ooo-technical-architecture.md`

### OOO-RULE-006
- **Statement**: OOO codenames are model version names; meanings are provisional and rollout is staged.
- **Type**: rollout
- **Status**: active
- **Source**: `docs/ooo-versioning-strategy.md`; `new/desktop/docs/OOO.md`

### OOO-RULE-007
- **Statement**: Not all model versions are enabled at once; users can only select enabled versions.
- **Type**: rollout
- **Status**: active
- **Source**: `docs/ooo-versioning-strategy.md`; `docs/ooo-technical-architecture.md`

### OOO-RULE-008
- **Statement**: Snapshot model is the checkpoint baseline: open checkpoint N directly from its manifest and blob refs.
- **Type**: algorithm
- **Status**: active
- **Source**: `docs/ooo-2d3d-data-structures-algorithms-plan.md` (Section 4.0)

### OOO-RULE-009
- **Statement**: Content-addressable storage governs artifact identity and dedupe via hash.
- **Type**: algorithm
- **Status**: active
- **Source**: `docs/ooo-2d3d-data-structures-algorithms-plan.md` (Section 4.05)

### OOO-RULE-010
- **Statement**: Binary payload auto-merge is disallowed by default; integration is human-reviewed.
- **Type**: policy
- **Status**: active
- **Source**: `docs/ooo-technical-architecture.md`; `docs/ooo-beta-team-playbook.md`

### OOO-RULE-011
- **Statement**: MVP lane keys are `model`, `drawings`, `presentation`, `other`.
- **Type**: policy
- **Status**: active
- **Source**: `docs/ooo-technical-architecture.md`; `new/desktop/docs/OOO.md`

### OOO-RULE-012
- **Statement**: Compare in MVP is visual + metadata first; semantic binary diff is not required for shipping.
- **Type**: policy
- **Status**: active
- **Source**: `docs/ooo-versioning-strategy.md`; `docs/ooo-beta-team-playbook.md`

### OOO-RULE-013
- **Statement**: Every merge-planning attempt must emit `ConflictEnvelopeV1` and block auto-merge when `primary` artifact conflicts are present.
- **Type**: algorithm
- **Status**: active
- **Source**: `docs/ooo-2d3d-data-structures-algorithms-plan.md` (Section 4.3); `docs/ooo-technical-architecture.md` (Section 6.3)

---

## Change protocol
- Add new rules with next sequential ID.
- Never delete old rules; mark as **superseded** and reference replacement ID.
- If implementation diverges from a rule, update this ledger in the same change set.

## Rule change log
Use this log to keep a lightweight audit trail of rule decisions.

| Date (UTC) | Author | Rule ID(s) | Change type | Summary | Rationale |
|---|---|---|---|---|---|
| 2026-03-23 | AI + Owner | OOO-RULE-001..012 | Added | Initial OOO baseline rules recorded | Establish single source of truth before beta scale-up |
| 2026-03-23 | AI + Owner | OOO-RULE-013 | Added | Conflict envelope v1 required for merge planning | Make merge/conflict behavior implementable and auditable |

Change type values:
- `Added`: new rule introduced
- `Updated`: wording/constraints changed without replacing rule ID
- `Superseded`: rule replaced by one or more new rule IDs
- `Deprecated`: rule intentionally retired with no replacement

