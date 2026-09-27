# Hey Doud product plan (teacher + OOO + data)

Status: planning (Sep 2026). Canonical loop law: `ooo/docs/hey-dood.md`. Ship order: Seals and Moments on host before widening Doud rings.

This doc answers: how Doud becomes as fluid as HeyClicky for **seeing and pointing**, while **knowing OOO** (vault, Seals, moments, commands), how **paid beta** users get value, and how we **collect training signal** without breaking privacy or modeling lag locks.

---

## 1. North star

**HeyClicky:** push-to-talk, strong cloud STT, screenshot + transcript, frontier model, spoken answer, cursor points at UI, no file edits.

**Hey Doud:** same **felt** loop, plus:

| HeyClicky | Hey Doud |
|-----------|----------|
| Generic screen teacher | Teacher that knows **which vault, sheet, last Seal, recent moments** |
| Points at controls | Points at controls **and** can run **named Dood commands** (Connect, Seal, Land when user said land) |
| No design history | **OOO memory ladder** (states, events, thin decisions) informs answers, never auto-Lands |
| Session-only | **Chronicle / Esi** can reflect the same project the host is on |

**Paid beta bar ($20/mo, invite-only):** Doud must save real time on Rhino + Illustrator tasks for **engineers, industrial designers, and architects**, not demo well in a vacuum.

---

## 2. Intelligence architecture (teacher loop)

We already split **ears** (local) from **brain** (server). Planning keeps that split.

### 2.1 End-to-end loop (target)

```
[User] push-to-talk or wake phrase
    -> STT (local default; optional cloud STT ring)
    -> Host: local coach (wake, Connect, Seal, status from OOO memory, no HTTP on EndCommand)
    -> If lesson / stuck: capture ONE frame + utterance + HeyDoodWorkContext
    -> POST /api/dood/hey (teacher)
    -> JSON: speak + steps + mark (nx, ny) + executes_geometry false
    -> Host: TTS speak + Doud mouse overlay + optional card
    -> Analytics (consent-gated): doud.lesson, mark_clicked, command_ok
```

**Do not** send mesh bytes or store screenshots. Image is single-use on the server (already true in `hey-dood.md`).

### 2.2 Model provider (Grok vs Claude vs OpenAI)

We do **not** need to pick one vendor forever. Esi already uses an **OpenAI-compatible** vision call:

- `ESI_HEY_DOOD_API_KEY`
- `ESI_HEY_DOOD_API_BASE` (optional)
- `ESI_HEY_DOOD_MODEL` (default `gpt-4o-mini`)

**Planning decision:**

| Tier | Use | Provider examples |
|------|-----|-------------------|
| **Fast teacher** | Short UI steps, arrow placement, Rhino/Illustrator chrome | `gpt-4o-mini`, Claude Haiku, Grok fast vision (if vision API available on chosen base URL) |
| **Deep teacher** | Multi-step workflows, ambiguous screen, cross-app | Claude Sonnet, GPT-4o, Grok larger vision |
| **Router** (later) | Same as HeyClicky changelog: route by utterance length / keywords / user tier | Small classifier or heuristic on Esi |

**Recommendation for pilot:** keep **one** configured teacher on prod (`ESI_HEY_DOOD_*`). Add **staging-only** A/B via env (e.g. esi-test = OpenAI mini, internal ring = Grok base URL) before advertising Grok in product copy.

**Grok specifically:** use only if xAI endpoint supports **vision + JSON-style** replies and latency is acceptable on esi-main. Otherwise Claude or OpenAI remains the default; Grok is a **swap-in base URL**, not a rewrite of `/api/dood/hey`.

### 2.3 What the teacher prompt must always include

Already in `heyDoodVisionPrompt`; extend in planning, not ad hoc:

1. Host app (Rhino vs Illustrator).
2. **OOO context lines** (vault, sheet, last Seal, moment list summaries).
3. Hard locks: Seal never Lands; no geometry edits; Land only when user said land.
4. Output schema: `speak`, `steps`, `mark` (normalized coords), `executes_geometry: false`.
5. Persona hint (optional field from profile later): engineer vs ID vs architect vocabulary.

### 2.4 Ears vs brain (fix the "not intelligent" feel)

| Layer | Owner | Pilot target |
|-------|--------|--------------|
| STT | Host + optional Esi | `base.en` or cloud streaming STT ring; push-to-talk; initial_prompt with Dood vocabulary |
| Intent (commands) | `HeyDoodCoach` local | Regex + blocklists; no cloud needed for Connect/Seal/status |
| Lesson (vision) | `/api/dood/hey` | Transcript + screenshot + OOO context |
| Voice out | Host TTS | Windows SAPI now; neural TTS ring later |

Intelligence users pay for is mostly **vision + OOO-aware copy**, not raw Whisper quality alone.

---

## 3. Doud mouse (HeyClicky-style pointer)

**Existing pieces:** Rhino overlay mark from lesson JSON; **dude mouse** badge (`HeyDoodTurn`, `HeyDoodSketch`); Illustrator panel mark.

**Product name:** **Doud mouse** (one chrome layer, not document geometry).

### 3.1 Behavior spec

1. **Idle:** hidden unless `my turn` or lesson active.
2. **Lesson:** arrow or circle at `(nx, ny)` on viewport or panel for ~2s, then fade; card can stay.
3. **My turn:** badge follows viewport corner; click-drag = glass sketch; coordinates feed next lesson as "circled near x,y" (no artboard/doc writes).
4. **Your turn:** hide badge and sketch.

### 3.2 Parity with HeyClicky

HeyClicky uses `[POINT:x,y:label:screenN]` from Claude. We already use **normalized mark** in JSON. Planning tasks:

- Multi-monitor: add `screen` or use Rhino view bounds only (pilot: single active view).
- **Mark feedback:** tap/click "wrong control" sends consent-gated `doud.mark_wrong` for training labels.
- Smooth motion (optional): animate mark over 200ms (park if low priority).

---

## 4. Who we serve (Rhino + Illustrator)

### 4.1 Industrial designer

- **Jobs:** form exploration, fillets, shell, export for viz, iteration between Seal checkpoints.
- **Doud phrases:** "show me fillet", "where is gumball", "seal this shape", "what did I do since last Seal".
- **OOO win:** Moments since last Seal explain **evolution**, not just current mesh.

### 4.2 Architect

- **Jobs:** massing, layers, dimensions, Rhino layout vs Illustrator diagrams, sheet discipline.
- **Doud phrases:** "connect this model", "land on yesterday's Seal", "show me layer panel", "which vault is this".
- **OOO win:** vault + sheet name in every lesson; Chronicle aligns with host `project_id`.

### 4.3 Engineer / mechanical

- **Jobs:** precise modeling, booleans, history trust, recoverable checkpoints before destructive ops.
- **Doud phrases:** "boolean union", "show me extrude", "dude land here", "catch me up".
- **OOO win:** Land trust + Seal ladder; Doud never replaces Land with guesswork.

### 4.4 Illustrator (same personas, 2D)

- Pathfinder, pen, Connect/Seal in panel, artboard context in vision PNG.
- Voice parity with Rhino where possible (Mic test, Listen, hey doud).

---

## 5. Training data and ML (honest plan)

Canonical corpora, Egyir vs Addo families, and source catalog: **`ooo/docs/egyir-addo-data-strategy.md`**.

We **do not** have a custom model today. We **should not** promise "training" to beta users. We **should** build a **data flywheel** so future models are **ours** (Doud + OOO), not a clone of HeyClicky's logs.

### 5.1 Principles

1. **Default off:** UX consent at install (`ux-consent.json`); analytics events in `CONSENT_GATED_EVENTS` only after Yes.
2. **Never in the default pipeline:** mesh bytes, full screenshots, raw audio, raw transcripts (see `DOUD_AI_NEVER` in `lib/doud/ai-fields.ts`).
3. **OOO structural signal is separate:** anonymized aggregates from Core/Esi (command names, Seal titles, moment labels, land reports) for product ML, not for sale as user content.
4. **Pilot memory ladder:** L1 geometry is least valuable; L2-L4 (states, events, decisions) align with what Doud should learn (`pilot-memory-ladder` rule).

### 5.2 Data tiers

| Tier | What | Storage | Use |
|------|------|---------|-----|
| **A. Run** | auth, plan, ring | existing DB | gating paid beta |
| **B. Teach (aggregate)** | vault count, seal count, hosts | existing admin | cohort health |
| **C. Consent UX** | `doud.wake`, `doud.action`, `doud.lesson`, `esi.page` | analytics | funnels, activation |
| **D. Lesson labels (new, opt-in)** | utterance hash, host, lesson_id, mark nx/ny, user thumbs up/down, `land.wrong_reported` | new table or event schema | train ranker / mark model |
| **E. OOO evolution (new, research)** | de-identified sequences: command → moment label → Seal name | batch export job | train "what happened next" without geometry |
| **F. Red team sets** | staff-only recorded sessions (explicit consent form) | secure bucket | eval STT + vision |

### 5.3 What "create training data" means in engineering terms

**Phase ML-0 (now):** evaluation only

- Golden utterances → expected `HeyDoodCoach` action (already unit tests in `HeyDoodCoachTests`).
- Golden screenshots (staff) → expected mark bbox (manual JSON fixtures).

**Phase ML-1 (beta):** logging under consent

- Extend `doud.lesson` payload: `{ lesson_id, host, action, mark, user_feedback }` no transcript text if policy stays strict; or **hashed transcript + manual review queue** for staff ring only.

**Phase ML-2:** intent model

- Train small classifier: transcript → `{ command | lesson | status | chitchat }` to reduce regex brittleness and accent pain.
- Train on **D. + synthetic** data; deploy on host offline.

**Phase ML-3:** mark model

- Input: cropped UI tile or full frame + utterance embedding.
- Output: nx, ny, control class (Rhino button taxonomy).
- Requires **F** and staff labeling tool in Admin.

**Phase ML-4:** OOO-aware coach

- Input: context features (seal_count, moment labels, host command sequence).
- Output: suggested next Seal name or "you may want to Land before boolean".
- Uses **E**; stays advisory (never auto-Land).

Custom weights are **post-pilot**; until then, frontier teacher + better STT + OOO context is the product.

### 5.4 Grok in the data story

Grok (or any teacher LLM) is **inference**, not training data, unless we log **structured lesson outcomes** with consent. Do not fine-tune on user screenshots without a separate legal/consent track.

---

## 6. Paid beta packaging

| Included | Not promised in MVP |
|----------|---------------------|
| Dood + Doud voice install | Always-on cloud recording |
| `/api/dood/hey` teacher for ring members | Custom accent model per user |
| OOO memory in status + prompts | Full geometry ML |
| Doud mouse + sketch chrome | Multi-app orchestration beyond Rhino/Illustrator |
| Renewal = belief signal (analytics) | HeyClicky feature parity (Fn PTT everywhere, personal dictionary v1) |

**Gate:** `hey_dood` ring + paid plan (`resolve-plan`) + device lease (Law 8).

---

## 7. Phased roadmap (engineering)

### Phase A: Hear reliably (host)

- `base.en`, Whisper `initial_prompt`, push-to-talk
- Reject junk call names (`did`, `not`, …)
- Separate STT failure copy from intent failure

### Phase B: Teacher loop quality (Esi)

- Router: fast vs deep model env flags
- Staging A/B: OpenAI mini vs alternate base URL (Grok/Claude)
- `doud.mark_wrong` + lesson feedback UI (consent)

### Phase C: Doud mouse polish (host)

- Unified mark animation; multi-view safe coords
- Illustrator mark parity with Rhino

### Phase D: Data flywheel (Esi + Admin)

- Schema for tier D events
- Admin export: consent cohort lesson outcomes (CSV, no images)
- OOO sequence export job (tier E, staff)

### Phase E: Custom ML (post-beta)

- ML-2 intent model in plugin
- ML-3 mark helper (optional second pass before showing arrow)

Each phase has Ops To-do rows on esi-test / p4x2q8 / tryesi per `ops-mvp-todos.mdc`.

---

## 8. Success metrics (pilot)

| Metric | Why |
|--------|-----|
| Mic test pass rate | STT path works |
| `doud.lesson` → user completes stated step (self-report or next command within 60s) | teacher useful |
| `land.wrong_reported` low | OOO trust |
| Renewal rate | paid beta belief |
| Seals per session with Doud on | Doud does not block core OOO loop |

---

## 9. Open decisions (need product call)

1. **Cloud STT default for paid ring?** (cost vs accent quality)
2. **Store hashed utterances for ML-1?** (legal copy update vs strict never-store)
3. **Grok as branded "Doud brain" vs invisible provider swap**
4. **Neural TTS priority** vs mark accuracy

---

## 10. References

- **CAD voice backlog (35 deliverables):** `ooo/docs/doud-voice-beats-heyclicky-plan.md`
- Egyir / Addo data strategy: `ooo/docs/egyir-addo-data-strategy.md`
- Loop and locks: `ooo/docs/hey-dood.md`
- Vision route: `new/esi/app/api/dood/hey/route.ts`, `new/esi/lib/ooo/hey-dood-vision.ts`
- Consent: `new/esi/lib/doud/ux-consent.ts`, `new/esi/lib/doud/ai-fields.ts`
- Pilot gates: `ooo/docs/pilot-readiness-tests.md`
- Parked UI ideas: `ooo/docs/chronicle-next-notes.md`
