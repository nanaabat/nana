# OOO Beta Team Playbook (Architecture Competition)

**Working beta playbook for a team working in both 2D and 3D tools.**  
Goal: make versioning (states + previews + restore) reliable enough to support real collaboration, review, and iteration.

Deadline target: **Tuesday (2026-03-10)**.

## 1) Who this is for
- Beta Team Lead (owns conventions, keeps the team moving)
- Contributors (Rhino/Illustrator/Photoshop/InDesign/Enscape/V-Ray users)
- Reviewer / Integrator (does comparisons and decides what becomes `current=true`)

## 2) What “works” means for the beta
We will accept the beta as successful if the team can do all of the following:

1. **Create project -> commit -> see it on the other side**
   - Web project appears on desktop after sign-in
   - Desktop commit appears on web timeline
2. **Restore a checkpoint**
   - Download returns the correct primary file for the chosen state
3. **Compare two checkpoints**
   - Team can understand changes quickly using previews + metadata (no semantic diff required)
4. **Divergence is safe**
   - If two people commit from different bases, nothing is silently overwritten
   - Team can still pick one for `current=true`

## 3) Setup checklist (day 0)
### 3.1 Use the correct environment
- Beta web host should be **the test host** (e.g. `esi-test.vercel.app`).
- Make sure desktop is configured to the same host (desktop header shows `API <host>`).

Reference: [`new/esi/docs/esi-test-desktop-sign-in-checklist.md`](new/esi/docs/esi-test-desktop-sign-in-checklist.md)

### 3.2 Team conventions we require
1. Every commit includes:
   - a lane (`model`/`drawings`/`presentation`)
   - an OOO model version name (Moment/Echo/Trace/Snapshot/Chronicle)
   - a commit message that includes the base state they are continuing (when applicable)
2. Every state includes at least:
   - a `primary` file (restore source)
   - a preview artifact when possible (compare source)

## 4) The OOO workflow (what contributors actually do)

### 4.1 The basic loop (repeat after meaningful changes)
1. Pick the lane that matches the type of output:
   - `model` for Rhino/Revit 3D model updates
   - `drawings` for plans/sections/graphics exports
   - `presentation` for decks/layouts
2. Select a **base state** from the timeline (the checkpoint you believe you are continuing).
3. Make your update in your authoring tool.
4. Export:
   - a primary file for restore
   - a preview (for compare)
5. Create a state (commit):
   - message follows the template below
   - OOO tier selection uses the guide in section 4.4
6. Wait for sync (desktop/web), then review on the web timeline if needed.

### 4.2 Commit message template (required)
Use:
`[Lane] [OOO-Tier] [Tool] Base=<state-id-or-label> Change="<short summary>"`

Examples:
- `[model] Trace Base=Model-v2 Change="Updated massing and facade rhythm"`
- `[drawings] Echo Base=Model-v3 Change="Reworked plan annotations; exported to A1"`
- `[presentation] Snapshot Base=Deck-v4 Change="Final jury layout export"`

If base selection is uncertain (rare), state why:
`Base=unknown (divergence drill) ...`

### 4.3 Lane discipline (how we make 2D/3D work consistent)
- Never use `model` lane for 2D drawings.
- Never use `drawings` lane for a model binary.
- `presentation` is where the jury-ready export lives.

This makes compare sessions understandable for a mixed team.

### 4.4 Choosing the OOO model version (practical rule for beta)
OOO codenames are **model version names**. Meanings are still being defined.
For beta consistency:

- Use the same model version name across a review cycle unless the lead requests a switch.
- If uncertain, use **Echo** as the default working model version.
- Treat names as version labels, not strict semantic promises at this stage.

## 5) How to export previews (2D and 3D)

### 5.1 2D tool export guidance (Contributor)
For Illustrator/Photoshop/InDesign:
1. Primary restore file:
   - `.ai`, `.psd`, `.indd` (or PDF if your workflow supports it)
2. Preview for compare:
   - `preview.png` or `preview.pdf`

Tip: keep preview exports consistent size/aspect so compare sessions look stable.

### 5.2 3D tool export guidance (Contributor)
For Rhino/Revit with Enscape/V-Ray renders:

MVP rule: upload one “preview artifact” that contains multiple views.
Recommended:
1. Primary restore file:
   - `.3dm` or `.rvt`
2. Preview artifact (single file):
   - one PDF or one combined image that includes:
     - front, back, left, right
     - optional perspective

Name your view files clearly if you export a collage:
`front.png`, `back.png`, `left.png`, `right.png` then assemble into one PDF/collage.

Why we do this for beta:
- The current commit payload is easiest when there is one preview file per checkpoint.

## 6) Collaboration: review, divergence, and converge (GitHub-inspired)

### 6.1 Review roles
- Reviewer compares and decides what becomes the new `current=true`.
- Contributor keeps committing without fear: append-only history preserves all checkpoints.

### 6.2 Divergence drill (Level 1 and Level 2)
When two contributors update from different bases:
- Both checkpoints should remain visible in the timeline.
- If someone is continuing from an older base, their commit message must include:
  - `Base=<older base> (stale-base warning)`

Expected behavior:
- No silent overwrite.
- Team can still pick one to become `current`.

### 6.3 “Merge” decision (how we converge)
Because we do not auto-merge binaries, converge is explicit:
1. Reviewer runs compare (web timeline) between the two states.
2. Reviewer chooses which version becomes `current=true`.
3. Optionally, reviewer creates an **integration checkpoint** (new state) that documents:
   - what was selected
   - what lineage/provenance it came from

Phase 1 technical limitation:
- Integration checkpoint may represent only one parent state in fields. The rest is documented in message metadata until schema upgrades exist.

## 7) Beta testing protocol (how we capture feedback)

### 7.1 Issue submission template (use this every time)
When something fails or is unclear:
1. Scenario name (example: `model->drawings handoff compare`)
2. Lane + OOO tier used
3. Steps to reproduce (numbered, minimal)
4. Expected result
5. Actual result
6. State ids involved (if visible)
7. Desktop vs web host used (desktop header host + URL)
8. Screenshots (especially compare/restore pages)

### 7.2 Severity rubric (how serious is it?)
- S0: data loss risk (history overwritten, primary missing on restore)
- S1: collaboration blocked (cannot see project/commit after sign-in)
- S2: compare/restore confusing (previews wrong or missing)
- S3: UX polish issue (label mismatch, minor copy)

Beta lead action:
- S0/S1: fix before expanding beta cohort.

## 8) Proposed beta schedule (architecture competition)
Use a simple cadence:

1. Day 1: team onboarding + first checkpoint in each lane
2. Day 2–3: divergence drill + restore drill
3. Day 4–6: multi-tool handoffs (3D -> 2D -> presentation)
4. Day 7: converge/merge decision drill + compare review sessions
5. Ongoing: weekly retrospective + update conventions

## 9) References (for testers)
- OOO tiers + desktop behavior: [`new/esi/new/desktop/docs/OOO.md`](new/esi/new/desktop/docs/OOO.md)
- 2D/3D surfaces and backend contracts: [`new/esi/new/desktop/docs/FEATURE_CHARACTERISTICS_2D_3D.md`](new/esi/new/desktop/docs/FEATURE_CHARACTERISTICS_2D_3D.md)
- Restore/compare philosophy: [`new/esi/docs/esi-mvp-state-versioning-restore-and-compare.md`](new/esi/docs/esi-mvp-state-versioning-restore-and-compare.md)
- Divergence/conflict safety policy: [`new/esi/docs/esi-mvp-multi-device-divergence-and-conflict-policy.md`](new/esi/docs/esi-mvp-multi-device-divergence-and-conflict-policy.md)

