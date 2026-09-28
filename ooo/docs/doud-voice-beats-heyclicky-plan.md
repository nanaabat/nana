# Doud voice beats HeyClicky (CAD plan)

Status: Sep 2026. Parent product context: `ooo/docs/hey-doud-product-plan.md`. Loop law: `ooo/docs/hey-doud.md`.

---

## Executive summary

**HeyClicky** wins on generic desktop: cloud STT, fast screenshot teacher, cursor marks, no file context.

**Doud** wins on **CAD-only** work in Rhino and Illustrator:

- Knows **vault, sheet, last Seal, moments since Seal** from the OOO memory layer (no invented geometry, no auto-Land).
- Speaks **named Dood commands** (Connect, Seal, Land only when the user said land) on the same paths as typed commands.
- **Local-first ears** (Whisper on PC, push-to-talk, CAD vocabulary prompt) so modeling stays **0-lag** on EndCommand.
- **Vision teacher** on one frame + utterance + `HeyDoodWorkContext` when the local coach cannot answer.

**OOO moat:** HeyClicky cannot see Seals, Chronicle, or Land trust. Doud ties voice to the same project_id Esi shows, without shipping mesh bytes or storing screenshots.

Land trust gates (pilot readiness) are **done**; this plan assumes they stay green while Doud widens.

---

## Numbered master backlog

### P0 Hear (local STT quality)

| ID | Acceptance (one line) | Host |
|----|-------------------------|------|
| DVP-001 | Default download and transcribe model is **ggml-base.en** under `~/.esi/whisper` | both |
| DVP-002 | **ggml-tiny.en** remains fallback when base is missing or transcribe fails | both |
| DVP-003 | Whisper **initial_prompt** includes Doud vocabulary (wake, Seal, Land, Connect, CAD nouns) | both |
| DVP-004 | Push-to-talk / listen loop does not block Rhino **EndCommand** or Illustrator host edits | both |
| DVP-005 | Mic test speaks **I heard: …** and sets `mic_ok` before continuous listen | both |
| DVP-006 | STT failure copy distinguishes quiet mic, missing Whisper, and empty transcript | both |
| DVP-007 | Illustrator panel can **bootstrap Whisper** (Mic test) without requiring Rhino MicTest first | Ill |
| DVP-008 | Optional cloud STT ring documented; local remains default for paid beta | Esi |

### P1 Brain (teacher + routing)

Lesson routing detail: `ooo/docs/doud-lesson-routing.md` (corpus keyword score, regex fallback, vision only on `stuck`).


| ID | Acceptance (one line) | Host |
|----|-------------------------|------|
| DVP-009 | Local `HeyDoodCoach` handles wake, status, Connect, Seal, Land intent without HTTP | both |
| DVP-010 | `/api/dood/hey` vision prompt always includes OOO context lines when connected | Esi |
| DVP-011 | Teacher JSON schema: speak, steps, mark, `executes_geometry: false` enforced | Esi |
| DVP-012 | Router heuristic (length / keywords) picks fast vs deep teacher env on staging | Esi |
| DVP-013 | `lesson_id` (or stable action id) on consent-gated `doud.lesson` telemetry | both |
| DVP-014 | Vision requests never persist screenshot bytes (single-use server) | Esi |
| DVP-015 | `DOOD_AI_NEVER` respected in prompts and analytics payloads | Esi |

### P2 Pointer (mark + sketch parity)

| ID | Acceptance (one line) | Host |
|----|-------------------------|------|
| DVP-016 | Normalized mark overlay (arrow/circle) with 2s hide matches teacher nx/ny | both |
| DVP-017 | Mark animation timing consistent Rhino vs Illustrator | both |
| DVP-018 | **Wrong control** UX sends consent-gated `doud.mark_wrong` with lesson id | both |
| DVP-019 | Illustrator **sketch / your turn** glass feeds vision note like Rhino | both |
| DVP-020 | Named command dispatch clicks live panel buttons only (Illustrator) | Ill |
| DVP-021 | Named command dispatch uses typed Rhino command queue (Rhino) | Rhino |
| DVP-022 | Lesson card shows steps readable in light and dark panel chrome | Ill |

### P3 OOO context (memory layer)

| ID | Acceptance (one line) | Host |
|----|-------------------------|------|
| DVP-023 | Rhino `HeyDoodMemory` sets **moment_count** and **recent_moments** like Illustrator panel | Rhino |
| DVP-024 | Status utterance speaks vault, sheet, last Seal, moments since Seal | both |
| DVP-025 | Vision POST includes `recent_moments` and `moment_count` when connected | both |
| DVP-026 | Memory read is local-only (journal + SealStore); no Core RTT on status | Rhino |
| DVP-027 | AccessPaused: Doud status says Land/sync paused; Seals still allowed | Rhino |
| DVP-028 | Disconnected status still includes read-only geometry note when available | Rhino |

### P4 Polish (beta fit)

| ID | Acceptance (one line) | Host |
|----|-------------------------|------|
| DVP-029 | Personal CAD dictionary file under `~/.esi` (local STT prompt extension) | both |
| DVP-030 | AccessPaused copy also on Illustrator when sync paused | Ill |
| DVP-031 | Analytics allowlist includes `doud.intro` and `doud.mark_wrong` | Esi |
| DVP-032 | UX consent gates new Doud analytics events | Esi |
| DVP-033 | Admin AI data catalog lists intro and mark-wrong sources | Esi |
| DVP-034 | Voice install stamp (`buddy: voice`) and plugin marker stay in sync | both |
| DVP-035 | Vitest + `Ooo.Client.Tests` cover coach, vision context, analytics allowlist | Esi |

---

## Summary table (deliverable counts)

| Phase | Rhino | Illustrator | Esi | Both hosts | **Phase total** |
|-------|-------|-------------|-----|------------|-----------------|
| P0 Hear | 0 | 1 | 1 | 6 | **8** |
| P1 Brain | 0 | 0 | 6 | 1 | **7** |
| P2 Pointer | 1 | 2 | 0 | 4 | **7** |
| P3 OOO context | 4 | 0 | 0 | 3 | **7** |
| P4 Polish | 0 | 1 | 4 | 1 | **6** |
| **Host column total** | **5** | **4** | **12** | **15 shared** | **35** |

**Grand total: 35 deliverables (DVP-001 through DVP-035).**

---

## This pass (implemented vs backlog)

Shipped in the Doud 1.8.63 voice slice (see git): DVP-001, DVP-002, DVP-003, DVP-007, DVP-023, DVP-025, DVP-027, DVP-031, DVP-032 (partial catalog), DVP-034.

Shipped in the Doud 1.8.64 HeyClicky slice: **DVP-004** (Rhino and Illustrator push-to-talk, default Ctrl+Shift+Space since 1.8.66; continuous listen gated by `~/.esi/hey-dood.json`), **DVP-006** (quiet vs missing Whisper vs empty transcript copy), **DVP-008** (partial: `doud_cloud_stt` ring + `POST /api/dood/stt/session` 501 skeleton, local default documented on `/dood`), **DVP-012** (partial: vision model router heuristic on `/api/dood/hey`), **DVP-016** (partial: Rhino mark overlay uses active viewport screen bounds).

Remaining backlog items stay ordered P0 to P4 above.

---

## References

- Product plan: `ooo/docs/hey-doud-product-plan.md`
- Loop: `ooo/docs/hey-doud.md`
- Vision: `new/esi/lib/ooo/hey-dood-vision.ts`, `new/esi/app/api/dood/hey/route.ts`
- Analytics: `new/esi/lib/analytics/allowed-events.ts`
