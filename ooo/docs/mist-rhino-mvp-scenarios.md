# Mist on Rhino — MVP scenarios (Echo → ORWD → Inum)

**Host:** Rhino (wedge). **Capability:** Mist (invite → same vault → branch → owner merge → push reflect).  
**Not a separate SKU** — same ACL + vault across the three product models.

Related: [mist-collaborator-cases.md](mist-collaborator-cases.md) · [ooo-echo-model-versioning](../../new/esi/docs/ooo-echo-model-versioning.md) · [ooo-orwd-model-versioning](../../new/esi/docs/ooo-orwd-model-versioning.md)

```mermaid
flowchart TB
  subgraph Echo["1. Echo MVP — ship first"]
    E1[Invite collab] --> E2[Branch write]
    E2 --> E3[Owner merge main]
    E3 --> E4[Push poll / Land]
  end
  subgraph ORWD["2. ORWD MVP — same Mist ACL"]
    O1[Explore branch] --> O2[Human accept to main]
    O2 --> O3[Push reflect]
  end
  subgraph Inum["3. Inum MVP — same vault scrub"]
    I1[Multi-surface Chronicle] --> I2[Compare / restore]
    I2 --> I3[No second invite system]
  end
  Echo --> ORWD --> Inum
```

---

## Shared Mist spine (all three)

| Piece | Behavior |
|-------|----------|
| Identity | One Core `vault_id` (`proj_*`) ↔ one Esi project via `ooo_vault_links` |
| Invite | Esi `project_collaborators` roles |
| Core token | **v2** HMAC with `vault_id=role` grants (`mintOooCoreTokenV2`) |
| Write ACL | Contributor → non-`tl_main` only; owner/maintainer → `tl_main` |
| Push MVP | Poll `GET /api/ooo/mist/push?vault_id=…&since=…` → `has_new` / `someone_pushed` |

---

## 1. Echo MVP (Rhino) — **first ship**

**Model:** `OOO-ECHO-r1` — past → present memory (capture, Land, History).

### Happy path (Case 1)

| Step | Actor | Action | Expect |
|------|-------|--------|--------|
| 0 | A | Echo Setup + OooConnect; solo capture green | Core + moments OK |
| 1 | A | Invite B as `contributor` | Collaborators API 200 |
| 2 | B | Sign in → session → OooConnect **same** project | Session `mist_vault_grants` includes vault; `core_token` v2 |
| 3 | B | Edit → submit to **branch** (`tl_collab_*`) | 201; `tl_main` unchanged |
| 4 | B | Propose merge (Merge room / PR) | Owner sees proposal |
| 5 | A | Accept → submit integration on `tl_main` | Contributor token would 403 on `tl_main` |
| 6 | A + B | Poll `/api/ooo/mist/push` | `has_new: true`; Land / refresh Chronicle |

### Echo-only pass criteria

- B never silent-writes `tl_main`.
- Both see new main head without emailing a `.3dm`.
- Viewer invite: read Chronicle + push poll; Core write 403.

### Implementation map (Echo)

| Layer | Status |
|-------|--------|
| v2 Core token + vault grants in session | Built |
| Core submit ACL (branch vs main) | Built |
| Moments + vault links for collaborators | Built (+ migration) |
| `GET /api/ooo/mist/push` | Built (poll MVP) |
| Rhino toast on `has_new` | **Next** — wire poll in AccessRecheck / History |
| Merge room UI as owner gate | Spec + PR merge helpers |

---

## 2. ORWD MVP (Rhino) — **after Echo Mist green**

**Model:** `OOO-ORWD-r0` — present → future explore. **Requires Echo** on the same vault.

### Happy path

| Step | Actor | Action | Expect |
|------|-------|--------|--------|
| 0 | — | Echo Mist Case 1 already green on vault | Same `vault_id` |
| 1 | B | ORWD Setup → **New explore** | Explore timeline (not `tl_main`) |
| 2 | B | Pattern / option work on explore branch | Mist contributor ACL still blocks `tl_main` |
| 3 | A | Review explore → **human accept** into main | Same owner/maintainer gate as Echo merge |
| 4 | A + B | Push poll | “Explore landed” / someone pushed |

### ORWD Mist difference

- Explore branches **never** auto-apply to `main` — Mist ACL + ORWD product rule align.
- No second invite system; same collaborators.
- Do not ship ORWD Mist until Echo Case 1 passes on Rhino↔Rhino.

---

## 3. Inum (TINUM) MVP — **after ORWD Mist green**

**Model:** Inum / TINUM — scrub / compare / restore across Studio, Desk, Echo (and later hosts).

### Happy path

| Step | Actor | Action | Expect |
|------|-------|--------|--------|
| 0 | — | Echo (+ ORWD) Mist green | Same vault + roles |
| 1 | A / B | Open Studio / Desk Chronicle on shared vault | Same moments both see |
| 2 | B | Scrub / compare branches | Viewer+ can read; no geometry write if viewer |
| 3 | A | Restore / set current from Inum surface | Owner/maintainer only (same `canSetMain`) |
| 4 | — | Push poll on Rhino | Reflects Inum-side main change |

### Inum Mist difference

- **No second invite system** — Mist ACL is the only membership.
- Cross-surface scrub is the product; Mist only supplies shared vault + roles.
- Cross-host (Rhino↔Revit) waits on second Echo host joint-test (Case 6).

---

## Ship order (Rhino)

1. **Echo Mist Case 1** — invite → branch → owner merge → push poll → Land  
2. **Echo Cases 3 + 5** — role gate + push UX in Rhino  
3. **ORWD Mist** — explore → human accept → push  
4. **Inum Mist** — multi-surface scrub on same vault  

Solo Echo G1 (Connect / See / Land / Persist) should stay green before inviting collaborators.

---

## API cheat sheet

| Call | Purpose |
|------|---------|
| `GET /api/ooo/session` | `core_token` (v2), `mist_vault_grants`, `linked_vaults` |
| `POST /api/projects/:id/collaborators` | Invite (owner) |
| `POST /v1/projects/:vault/records` | Core submit — ACL by role + timeline |
| `GET/POST /api/ooo/chronicle/moments` | Mirror — collaborator read/write by role |
| `GET /api/ooo/mist/push?vault_id=&since=` | “Someone pushed” poll MVP |
