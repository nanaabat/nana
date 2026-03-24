# OOO Merge Room v1 (2-Day Build Spec)

Killer beta feature for paid conversion: a daily workflow where the team produces one trusted "Current Build" with clear change visibility and explicit approval.

## 1) Feature definition
**Merge Room** is a focused collaboration screen that lets a multi-role team:
1. Pull latest updates across lanes
2. Review visual + metadata deltas
3. Resolve conflicts with guided actions
4. Create one integration checkpoint
5. Publish one approved `current=true` state for the day

## 2) Target users
- Architect
- Urban architect
- Landscape architect
- Renderer
- Site model owner

## 3) Why this wins (conversion hypothesis)
Teams pay when daily coordination pain disappears.

Merge Room removes:
- "Which file is latest?"
- "Who approved this version?"
- "Did this 3D update break our 2D package?"

Primary conversion KPI:
- **Daily Merge Room Completion Rate** = days with at least one approved current build / active team days.

## 4) Scope for v1 (must ship in 2 days)

### In scope
- Lane board: `model`, `drawings`, `presentation`, `other`
- Change cards per lane:
  - author
  - timestamp
  - preview
  - short metadata delta
- Conflict panel from `ConflictEnvelopeV1`
- Required integration rationale text box
- "Create integration checkpoint" action
- "Set as Current Build" action
- Daily summary note (stored with integration checkpoint)

### Out of scope
- Automatic binary merge
- Advanced branch graph visualization
- Deep geometry semantic merge
- Plugin/tool-side automation

## 5) UX flow (single session)
1. Open Merge Room for project.
2. Click **Refresh** (loads latest lane heads + pending conflicts).
3. Review lane cards and compare previews.
4. If conflict exists:
   - inspect conflict envelope
   - pick resolution action (`keep-left`, `keep-right`, `integration`)
5. Enter required rationale.
6. Click **Create Integration Checkpoint**.
7. Click **Set Current Build**.
8. Optional: add "daily summary" note.

## 6) Data + API contract (v1)

### Existing primitives used
- `StateCommit`
- `RefPointer`
- `ConflictEnvelopeV1`

### Minimal endpoints (can be incremental wrappers around existing APIs)
- `GET /api/projects/:id/merge-room/overview`
  - returns lane heads, latest states, pending conflicts
- `POST /api/projects/:id/merge-room/integrate`
  - inputs: `base/left/right`, decision, rationale
  - output: integration state id
- `POST /api/projects/:id/merge-room/set-current`
  - inputs: `state_id`
  - output: updated current state id

### Required write fields
- `integration_of_base_state_id`
- `integration_of_left_state_id`
- `integration_of_right_state_id`
- `integration_decision_summary`
- `integration_decided_by_user_id`
- `integration_decided_at`

## 7) Metrics (must emit from day 1)
- `merge_room_opened`
- `merge_room_completed`
- `merge_resolution_time_ms`
- `conflict_detected`
- `integration_created`
- `current_build_set`

## 8) 2-day execution plan

### Day 1 (backend + skeleton UI)
- Build overview endpoint.
- Build integrate endpoint with required rationale validation.
- Build set-current endpoint wrapper.
- Render Merge Room skeleton with lane cards and conflict panel.
- Wire basic metrics events.

**Day 1 done when**
- Team can open Merge Room, view lane heads, and see conflict panel data.

### Day 2 (interaction + QA + polish)
- Finalize conflict actions and integration flow.
- Enforce required rationale.
- Add "Set Current Build" and success confirmation.
- Add daily summary input saved with integration checkpoint.
- Run scenario QA:
  - no conflict fast path
  - conflict with human integration
  - stale-base warning path

**Day 2 done when**
- One full daily merge session can be completed end-to-end in <=15 minutes by beta team lead.

## 9) Acceptance criteria
- At least one integration checkpoint can be created and set as current from Merge Room.
- Every integration has actor + timestamp + rationale.
- No silent overwrite of source states.
- Conflict and non-conflict paths both complete successfully.
- Daily summary captured for the published build.

## 10) Rollout
- Enable for Echo model version only.
- Pilot with current architecture competition team.
- Collect 5 consecutive active days before widening rollout.
