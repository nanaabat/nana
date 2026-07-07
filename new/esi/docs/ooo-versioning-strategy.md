# OOO Versioning Strategy (Desktop + Web)

**Working draft for a beta architecture-team test.** Deadline target: **Tuesday (2026-03-10)**.

## 1) What problem we are solving
Your team is working with mixed creative outputs (2D: Rhino/Illustrator/Photoshop/InDesign drawings and decks; 3D: Rhino/Revit models and rendered views). You need versioning that is:

- **Reliable**: every commit is preserved (no silent overwrites).
- **Reviewable**: you can compare two checkpoints even when you cannot do a “semantic diff” for binaries.
- **Restoreable**: you can download the exact files for a chosen state.
- **Collaborative**: multiple contributors can work at the same time without destroying each other’s work.

This doc defines **OOO** as the shared mental model we’ll use across desktop and web.

## 2) OOO in one sentence (layman version)
**OOO is how we label and structure creative change-tracking so each saved checkpoint (a “state”) is traceable, comparable (via previews + metadata), and safe to restore.**

OOO itself is currently a **working name**. The meaning will evolve, but we will standardize the vocabulary now so your beta team can work consistently.

## 3) The OOO model versions (codenames)
OOO uses codenames in **two layers** — don’t mix them:

1. **Product tiers / SKUs** (what you buy): **Moment**, **Trace**, **Echo**, … — see [`docs/ooo-bundle-matrix.md`](ooo-bundle-matrix.md).
2. **Pulse codenames** (what **bumped** this release): **Moment**, **Trace**, **Echo**, **Atlas**, **Confluence**, … — same *words* can appear in both layers with different meanings. Example: **Trace pulse** = FS+COMMIT+MAP bumped together; **Trace tier** = audit-heavy SKU. Full map + rules: [`docs/ooo-pulse-codenames.md`](ooo-pulse-codenames.md).

| Codename (tier / SKU) | Current meaning |
|---|---|
| **Moment** | Minimal tier in bundle matrix (often COMMIT-only emphasis) |
| **Echo** | Named bundle **`OOO-ECHO-r1`** (FS + COMMIT + MAP + PTR [+ MERGE]); revision bumps when any pin changes — [`docs/ooo-bundle-revisioning.md`](ooo-bundle-revisioning.md), pillar table [`docs/ooo-echo-model-versioning.md`](ooo-echo-model-versioning.md) |
| **Trace** | Audit-heavy tier (SKU) — not the same as **Trace pulse** |
| **Snapshot / Arc** | Tier placeholders in matrix; **Arc** is the longest narrative SKU — **not** the OOO **Chronicle** (history log). Pulse names avoid duplicating Chronicle (use **Confluence** for MAP+MERGE bumps) |

Model-version rollout policy:
- Not all model versions are enabled at once.
- We enable versions progressively as each behavior profile becomes reliable.
- Users can choose only from the model versions currently enabled in their environment.

Where this appears in the UI today:
- Desktop commit panel exposes **`Layer`** (maps to backend `lane_key`) and **`OOO`** (a codename tier stored per tab and sent on push as multipart field `ooo_version`).  
  See: [`new/esi/new/desktop/docs/OOO.md`](new/esi/new/desktop/docs/OOO.md).

## 4) Git/GitHub inspiration, translated for creative binaries
We use Git/GitHub as inspiration for user mental models, not for binary diff tooling.

### Mapping table
- **Git repo** -> **Esi Project** (stable container)
- **Commit** -> **Esi State** (a checkpoint in the project timeline)
- **Branch** -> **Lane + lineage path** (practical equivalent in MVP+)
- **HEAD/current** -> **the project’s `current=true` state**
- **Merge** -> **explicit human-reviewed converge** (no blind auto-merge for binaries)

### Why we do “explicit human converge” instead of auto-merge
For creative binaries (AI/PSD/INDD/3DM/RVT), automatic merging usually produces broken or meaningless results. Our safe default:

- **Never delete working history.**
- If two people diverge, **both states remain**.
- “Merge” is a **human act**: the team chooses which state becomes the next `current` and optionally creates an “integration” checkpoint that documents how it converged.

This approach matches the planned policy for divergence and conflict: append-only history, newest successful finish becomes `current`.  
See: [`new/esi/docs/esi-mvp-multi-device-divergence-and-conflict-policy.md`](new/esi/docs/esi-mvp-multi-device-divergence-and-conflict-policy.md).

## 5) Layer / lane model for 2D and 3D
Desktop currently treats **`Layer`** as a lane selector and sends it as backend `lane_key`.

Backend-supported lane values (today):
- `model` | `drawings` | `presentation` | `other`  
See: [`new/esi/new/desktop/docs/FEATURE_CHARACTERISTICS_2D_3D.md`](new/esi/new/desktop/docs/FEATURE_CHARACTERISTICS_2D_3D.md) and [`new/esi/new/desktop/docs/OOO.md`](new/esi/new/desktop/docs/OOO.md).

### How we want your beta team to use lanes
For the architecture-competition beta, we will standardize this pattern:

- **3D work** (Rhino/Revit models, massing, mass updates) -> lane `model`
- **2D work** (plans/sections/diagrams produced in Illustrator/Photoshop) -> lane `drawings`
- **Jury-ready deliverables** (InDesign decks, exported presentation PDFs) -> lane `presentation`

If a contributor works in a different tool, the lane still stays the same; only the file types change.

## 6) Commit “checkpoints” that make compare + restore work
Since we cannot reliably compute semantic diffs for binaries in MVP, we make every checkpoint reviewable with:

1) **Metadata** (message, timestamp, lane, lineage hint)
2) **Previews** (uploaded by the user)
3) **Exact primary files** (downloadable for restore)

### 2D rule (recommended for MVP+)
- Primary file: the real design binary (`.ai`, `.psd`, `.indd`, etc.)
- Preview export: `preview.png` or `preview.pdf`

Compare uses side-by-side previews + metadata.

### 3D rule (recommended for MVP+)
- Primary file: real 3D model (`.3dm`, `.rvt`)
- Preview pack: a small set of user-exported reference images (2D views)
  - Minimum recommended: `front.png`, `back.png`, `left.png`, `right.png`
  - Optional: `perspective.png`

This creates a “human diff” experience without server-rendering pipelines.

The compare/restore philosophy is defined here:  
[`new/esi/docs/esi-mvp-state-versioning-restore-and-compare.md`](new/esi/docs/esi-mvp-state-versioning-restore-and-compare.md)

## 7) Desktop + web sync expectations (what “in sync” means)
Our success criterion for the beta is simple:

- When you **create or update** a project on the web and you are signed in on the desktop, the desktop should **eventually reflect the new project**.
- When you **push commits** from desktop, the web should **eventually show** the new states in the project timeline.

For the beta, “eventually” means within **15–30 seconds** under normal network conditions.

The desktop already refreshes the project list and refreshes timeline views after pushes; for the beta we will rely on those guarantees and validate them with the team.  
See: [`new/esi/new/desktop/src/renderer/renderer.js`](new/esi/new/desktop/src/renderer/renderer.js) (refreshProjectList + sync loop).

## 8) Now vs Next (what is standardized for beta)
### What we standardize today (for the beta team)
- Lane discipline (`lane_key`)
- Commit messages and parent/lineage hints (where available)
- Primary + preview upload contract (so compare/restore work)
- Safe divergence policy (append-only states; explicit human converge)

### What is “next” (expected to evolve after beta)
- Rich branching UI that behaves like “real Git branches”
- Merge proposals and explicit integration records (schema/UI changes)
- Deeper 2D/3D semantics beyond file type + previews

## 9) Beta success criteria (how we know OOO works)
We define success as:

- A tester can do: **create project -> commit -> see it on the other side** without manual hacks.
- A tester can do: **restore** a chosen checkpoint and get the correct primary file.
- A tester can do: **compare** two checkpoints and reliably understand what changed using previews + metadata.
- A tester can do: **parallel work** (two people diverge) and nothing is silently lost.
- Collaboration is understandable: when there’s divergence, the UI and docs say what happens next.

## 10) Rules ledger
All active OOO rules and invariants are tracked in:
- [`docs/ooo-rules-ledger.md`](docs/ooo-rules-ledger.md)

