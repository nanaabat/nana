# Mist beta entitlements

Esi-side rules for Mist on paid beta. Engine model: [`ooo/docs/mist-model.md`](../../../ooo/docs/mist-model.md) · [ADR-013](../../../ooo/docs/decisions/013-mist-collaboration.md).

---

## Caps

| Entitlement | Beta value | Notes |
|-------------|------------|--------|
| Collaborators per vault | **100** | Count of rows in `project_collaborators` + pending invites (excludes owner). Enforce on invite upsert. |
| Live mutators per document session | **2** | ADR-014; feature-ring gated until Phase 3. |
| Live observers | Unlimited (tune later) | Still requires vault read role. |

Plan constant: `planLimits[plan].maxCollaborators` (see `lib/constants/plans.ts`). Staff is unlimited. Pro Beta is 100. Free / Pro (GOS-only) are 0.

---

## Token minting

When OOO session is `ready` and `OOO_CORE_AUTH_SECRET` is set:

1. Collect vault grants for the user:
   - Owner of `ooo_vault_links` → role `owner`
   - `project_collaborators` join to vault link → mapped role
2. Mint **`mintOooCoreTokenV2(userId, grants)`**.
3. If grants empty, fall back to v1-shaped solo token (legacy) only when the user has no vault ACL yet.

Core enforces contributor ≠ write `tl_main` and owner/maintainer `allow_set_main` when v2 is presented.

---

## Session payload (Mist fields)

`GET /api/ooo/session` (and desktop equivalents) should expose:

```ts
mist?: {
  max_collaborators: number;
  live_mutators_max: number; // 2 when live enabled
  live_enabled: boolean;     // feature ring + plan
  vault_grants: Array<{ vault_id: string; role: string }>;
}
```

`linked_vaults` must include vaults the user **collaborates on**, not only owns.

---

## Invite API

`POST /api/projects/[id]/collaborators`:

- Owner only (existing).
- Before upsert of a **new** user: if `hasReachedCollaboratorCap(ownerPlan, seatCount)`, return **403** with a clear message (Staff never capped).
- Updating role for an existing collaborator does not consume an extra seat.

---

## Feature rings

| Ring key | Meaning |
|----------|---------|
| `mist_live` | Gates `session.mist.live_enabled` (default ring: beta). Migration `20260714010000_mist_live_feature_flag.sql`. |

Promote build ≠ open live ring. Ship ACL on esi-test before widening `mist_live` to public.

---

## Analytics

Events: `mist.invite`, `mist.collaborator_cap_hit`, `mist.session_ready`, later `mist.live_join` / `mist.checkpoint`. Never attach mesh bytes.
