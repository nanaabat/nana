# OOO UI/UX edge-case checklist

Use this checklist before exposing replay, staging, PR, and memory surfaces publicly.

## 1) Error handling and trust

- Never show raw backend/database messages directly to end users.
- Differentiate `permission`, `not deployed`, `network`, and `server fault` in user copy.
- Provide a recovery action for every error: `Retry`, `Switch to Moments`, `Seed replay`, or `Sign in again`.
- Ensure partial failures are explicit (e.g., list loaded but detail failed).
- Include support-ready diagnostics separately (logs), not in primary UI copy.

## 2) Readiness and gating

- If a mode is `hidden` or `internal`, do not surface it in normal user mode.
- If readiness stage changes during session, preserve user context and show a transition hint.
- Prevent contradictions where feature is hidden but calls-to-action still target it directly.
- Cache readiness with invalidation after writes (`seed`, `create`, `refresh`).
- Keep readiness policy consistent across related endpoints for the same surface.

## 3) Empty states

- Distinguish true-empty (`0 records`) from failed-load states.
- If filtered results are empty, show "clear filter" guidance.
- Provide first-step CTA in empty states (seed or create first item).
- Keep detail pane useful when no row selected (examples + next action).
- Avoid dead-end messages like "No records" without actions.

## 4) Interaction and concurrency

- Disable duplicate writes while a write is in-flight.
- Guard against race conditions when mode changes during fetch.
- Ensure refresh is idempotent and does not duplicate seeded records.
- Handle long-running operations with progress text and timeout copy.
- Keep keyboard navigation and focus order stable in split-pane layouts.

## 5) Data integrity and model coherence

- Handle dangling references (event exists, linked state/artifact missing).
- Validate project scoping to prevent cross-project leakage.
- Resolve ordering ambiguities from clock skew or delayed writes.
- Mark inferred fields as inferred; avoid presenting uncertain data as confirmed.
- Detect and surface mismatched branch/head lineage cleanly.

## 6) Permissions and collaboration

- Handle role-specific visibility without generic 500 errors.
- Ensure role changes propagate without requiring app restart where possible.
- Avoid policy recursion pitfalls in collaborator reads/writes.
- Differentiate read access from write access in copy and CTA availability.
- Prevent showing controls that are guaranteed to fail for current role.

## 7) Visual hierarchy and readability

- Prioritize status hierarchy: mode readiness -> data state -> action hints.
- Ensure error banners are legible and not visually drowned by dark surfaces.
- Keep controls and feedback aligned; avoid split attention with unrelated metadata.
- Use concise, user-facing language and reserve technical detail for logs.
- Ensure labels and hints pass contrast requirements in dark mode.

## 8) Product copy and messaging standards

- Follow "What happened / What it means / What to do now" structure.
- Keep mode-level messages distinct from row/detail-level messages.
- Avoid blameful wording; focus on state and next action.
- Include deterministic post-action confirmation (what changed and where).
- Maintain consistent terms: `moment`, `event`, `decision`, `outcome`, `episode`, `constraint`.

## 9) Release readiness checks

- Test each surface in four states: empty, partial, healthy, failing.
- Verify gating (`hidden/internal/beta/public`) with real staged datasets.
- Verify seeded demo flows do not pollute production interpretation metrics.
- Confirm fallback behavior remains stable when one endpoint degrades.
- Run role matrix tests (`owner`, `maintainer`, `reviewer`, `contributor`, no access).

## 10) Minimum UX quality bar before public release

- No raw backend errors in user-visible surfaces.
- Every error has at least one obvious recovery action.
- Empty states include concrete next steps.
- Readiness gating is deterministic and explainable.
- Core replay journey (`Moments` + one advanced mode) succeeds reliably with real project data.
