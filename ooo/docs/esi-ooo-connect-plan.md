# OOO ↔ Esi Connect — Same Memory Everywhere

**Why this exists:** When you invite a collaborator, they download your design and get **the same history you had in Rhino** — not a flat file. When someone forks (open source or commercial), OOO keeps lineage **exact** behind the scenes. Esi is the product; OOO is the engine.

Related: [ADR-012](../decisions/012-vault-binding-and-esi.md) · [Paid Beta](esi-paid-beta-launch.md) · [Rhino connect](../connectors/ooo-for-rhino/docs/ESI-PAID-BETA-CONNECT.md)

---

## One ID, one story

```
Rhino .3dm  ──bind──►  vault_id (proj_…)  ◄──same──►  Esi project
                              │
                              ▼
                         OOO Core (truth)
                              │
                              ▼ mirror
                         Esi Time Machine + Pulse
```

| Layer | Role |
|-------|------|
| **OOO Core** | Records, branches, Land — source of truth |
| **Rhino connector** | Capture, connect, sync moments to Esi |
| **Esi** | Time Machine, collaborators, forks, licensing, pulse |

**User language:** *“Connect in Rhino = connect on Esi. Same project.”*

---

## Vocabulary

| OOO (engine) | Esi (product) | User hears |
|--------------|-----------------|------------|
| Vault / `vault_id` | Project | “Your project” |
| Record | Moment | “Every move becomes a moment” |
| Chronicle | Timeline | “Full story of the model” |
| Land | Jump | “Scrub the Time Machine or Land in Rhino” |
| Branch / timeline | Branch lane | “Explore a different future” |
| Unbind session | Disconnect | “Stop recording; history stays” |

---

## Flows

### Connect (Rhino → Esi)

1. Sign in to Esi (+ paid beta if required)
2. `/connect/rhino` → download setup script → `~/.esi/config.json`
3. Install OOO for Rhino plugin
4. `OooConnect` → gate session → link vault → write anchor + `esi_project_url`
5. Each record → Core + `POST /api/ooo/chronicle/moments` → Time Machine

### Disconnect

- `OooDisconnect` — stops capture; **does not** delete history or Esi project
- Vault anchor on disk unchanged; reconnect anytime

### Collaborators (Mist - ADR-013)

- Invite on Esi project → collaborator gets access to **same `vault_id`**
- Download / open → OOO replays **same chronicle** from Core (hosted)
- Beta: max **5** collaborators per vault (`planLimits.maxCollaborators`)
- Session mints Mist **v2** Core tokens with vault grants (owner + collaborators)
- Live shared canvas (2 mutators + observe) is Phase 3 ([ADR-014](decisions/014-mist-live-session.md)); durable ACL ships first
- Spec: [mist-model.md](mist-model.md) · Esi [mist-beta-entitlements.md](../../new/esi/docs/mist-beta-entitlements.md)

### Fork (design)

- Fork on Esi → **new `vault_id`**, `fork_parent_vault_id` points to source
- OOO copies chronicle from parent at fork point — exact lineage
- License on Esi project (MIT, commercial, etc.) gates **access**, not OOO truth
- Commercial fork without payment → Esi entitlement blocks connect; OOO engine unchanged

---

## What is built (this phase)

| Piece | Status |
|-------|--------|
| `ooo_vault_links` — vault ↔ Esi project | Migration + API |
| `ooo_moments` — record mirror for Time Machine | Migration + API |
| `ooo_timeline_lanes` — branch labels | Migration |
| Rhino `LinkVault` on connect | Built |
| Rhino `SyncMoment` on each record | Built |
| Studio Time Machine reads live moments | Built |
| Pulse includes OOO moments | Built |
| `/connect/rhino` setup wizard | Built |
| `OooDisconnect` | Built |
| Hosted Core + collaborator ACL (Mist v2 + invite-5) | Phase 1 (ADR-013) |
| Branch tip visibility across teammates | Phase 1 |
| Mist live session (2 mutators + observe) | Phase 3 Core HTTP + Rhino History controls (overlay apply still thin) |
| Fork copy chronicle in Core | Not yet |
| License / commercial paywall on fork | Not yet |

---

## APIs

| Route | Purpose |
|-------|---------|
| `POST /api/ooo/projects/link` | Bind `vault_id` → create/link Esi project |
| `GET/POST /api/ooo/chronicle/moments` | Read/write moment mirror |
| `GET /api/rhino/setup` | Handoff for `~/.esi/config.json` |
| `GET /api/studio/chronicle` | Includes `ooo_moments` per linked vault |

---

## Apply migration

```sql
-- new/esi/supabase/migrations/20260618120000_ooo_connect.sql
```

**Hosted test:** see [`esi-test-ooo-hosting-plan.md`](esi-test-ooo-hosting-plan.md) for `esi-test.vercel.app` + always-on Core (no localhost).

---

## Test

1. Apply migration
2. Sign in → `/connect/rhino` → run setup script
3. Rhino `OooConnect` → see “OOO ↔ Esi: project linked”
4. Move objects → Studio Time Machine shows **Live · OOO** moments
5. Activity pulse increases on record days
6. `OooDisconnect` → capture stops; moments remain on Esi

---

## Next (collaborators + forks)

1. Mist Phase 1: invite-5 + v2 token mint + collaborator vault list (Gate 5 ACL)
2. Branch tip visibility in Rhino History; promote main for owner/maintainer
3. Fork API — new vault + copy chronicle + `fork_parent_vault_id`
4. License field on project — block connect/download when commercial terms require payment
5. Mist Phase 3 live session when Phase 1 exit criteria pass
