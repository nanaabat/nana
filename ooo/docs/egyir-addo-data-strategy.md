# Egyir and Addo data strategy (OOO corpora + ML path)

Status: planning (Sep 2026). Canonical teacher loop: `ooo/docs/hey-dood.md`. Product packaging: `ooo/docs/hey-doud-product-plan.md`. Pilot memory contract: `ooo/docs/pilot-knowledge-ladder.md`.

---

## Executive summary

OOO is a **memory layer** for how physical things get made: not only final geometry, but states through time, events between states, and (thin in pilot) decisions about why. That ladder is the spine for every intentional dataset we build. We do **not** train a frontier foundation model from scratch. We use commercial and open models at inference time, add our own **spatial and geometry encoders** on top of OOO pool and descriptor data, and move through retrieval (RAG), tool use, fine-tunes, reinforcement learning, and eventually proprietary weights where the corpus justifies it.

Training signal must be **split corpora**, not one undifferentiated blob. Three families of data mirror how humans actually work: **spatial and geometry evolution** (what changed in the model), **Doud experience** (voice, coaching, UI pointing, OOO-aware guidance), and **studio behavior** (commands, workflows, Land trust, product funnels). Each corpus has its own consent gates, export shape, and model consumers. Paid beta ($20/mo, invite-only, no free tier) funds hosting and produces renewal and activation metrics; UX consent at install gates Doud-specific analytics. Analytics and third-party ML sinks never receive mesh bytes, full records, or stored vision frames.

**Egyir** and **Addo** are internal model family names (like product codenames for teacher vs lab). **Egyir** models teach: speech, lessons, mark placement, intent routing, and OOO-context copy that respects hard locks (Seal never Lands, Land only when the user said land). **Addo** models explore geometry futures: spatial reasoning, "what if" branches on the evolution corpus, simulation and ranking over descriptors and hashes, not raw mesh in events. Routing sends utterances and tasks to the right family; both families read from overlapping OOO truth via tools and RAG, never by bypassing Land or pull-configuration.

---

## OOO memory ladder mapped to dataset tiers

Reference levels L1-L10: `ooo/docs/pilot-knowledge-ladder.md`. Pilot ships L1-L4; L5-L10 are documented intent, not beta promises.

| L | Name | OOO store (engine) | Dataset tier | Primary corpus | ML use (honest) |
|---|------|-------------------|--------------|----------------|-----------------|
| **1** | Geometry | Content-addressed pool, `SpatialEntity`, tip CAD blobs | **T1 Spatial** | Hashes, bounds, format, layer refs; tip CAD `content_hash` on Seal; geometry descriptors (ORWD shards) | Addo encoders, retrieval keys, eval Land exactness |
| **2** | States | Records, timelines, branches, `pull_configuration`, Land | **T1 + T2 Evolution** | Record ids, timeline ids, branch graph, configuration snapshots (export jobs, not analytics) | Addo "state transition" models; Egyir status answers |
| **3** | Events | Deltas, `change_summary`, command labels, sequence | **T3 Studio behavior** | `command.used`, capture labels, offline journal flush metrics, moment labels | Workflow models, command prediction, cohort health |
| **4** | Decisions | `record.memory` (intent, tags) | **T2 Evolution (thin)** | Optional text on fork, merge, named markers | Egyir advisory copy; Addo ranking with human labels |
| **5** | Relationships | `Relation` metadata | **T1 metadata (pilot thin)** | Dependency edges when present | Not pilot ML commitment |
| **6** | Provenance | Branches, marriage, stable `node_id` | **T2 Evolution** | Branch events, merge outcomes | Sequence models without geometry bytes |
| **7-10** | Perf, collab, as-built, cross-project intelligence | Mostly future | **Parked** | External markers, Esi UX later | Post-pilot |

**Crosswalk to hey-doud product tiers** (see `hey-doud-product-plan.md` section 5.2):

| Product tier | Hey-doud letter | Maps to ladder |
|--------------|-----------------|----------------|
| Run / billing | A | (not ML corpus) |
| Teach aggregates | B | L2-L3 counts only |
| Consent UX events | C | Doud + Esi funnels |
| Lesson labels | D | L3 + Egyir supervision |
| OOO evolution sequences | E | L2-L4 de-identified |
| Staff red team | F | Egyir eval only |

---

## Data sources catalog (today and near-term)

What we **can** derive from Esi web and Doud hosts. "Collected" means in production code path; "Near-term" means schema or doc intent, not fully wired.

### Esi web and platform

| Source | Examples | Consent / ACL | In analytics? | Notes |
|--------|----------|---------------|---------------|-------|
| Auth and profile | `user_id`, email, handle, name | Run tier | No PII in event props by default | `DOUD_AI_FIELDS` |
| Billing / paid beta | plan, Stripe status, invite code, renewal webhooks | Run tier | Admin events only | `esi-paid-beta-launch.md` |
| Projects / vaults | `project_id`, titles, sheet list, cover still URLs | Project ACL | Counts in Admin AI | Chronicle binding ADR-012 |
| Echo Seals (`ooo_echo_seals`) | Seal names, tip ids, sheet, timestamps | Project ACL | Seal **names** in teach tier, not mesh | Web Seals page |
| Chronicle / timeline rows | History mirror of Core | Project ACL | Not in client analytics sink | Gate 4 dual check; mirror **not fully wired** |
| Tip CAD / vault package | `tip_artifact.content_hash`, signed URLs | Project ACL | `tip_cad.committed` etc., **hash only** | Open Exact / Download |
| Viewport / Seal stills | CAS URLs, witness vs studio | Project ACL | Not in analytics | Two cameras rule |
| UX consent | `doud_ux_consent`, `~/.esi/ux-consent.json` | Explicit opt-in | Gates events | `POST /api/doud/ux-consent` |
| Analytics pipeline | `analytics_events`, allowlist | User session + sanitize | Yes | `allowed-events.ts`, blocked prop keys |
| Landing analytics | Separate table | Public/marketing | No mesh | `landing_analytics_events` |
| Device lease | `host_profile`, `device_id`, expiry, user link | Law 8, hashed token | **Not** in product analytics today | `echo_device_leases` |
| Admin AI data | Aggregated Doud AI user rows | Admin capability | Display only | `/api/admin/doud-ai`, `doud-ai-users.ts` |
| ORWD training store | Pattern models, embedding index shards | Vault scoped | Inline JSON blobs, content-addressed | `ooo_orwd_training_blobs` |
| Mnem burns | Derived from analytics | Internal | Event mapped burns | `mnem-burns.ts` |

### Doud / Rhino / Illustrator (host)

| Source | Examples | Consent / ACL | In analytics? | Notes |
|--------|----------|---------------|---------------|-------|
| Capture journal | Local JSONL, offline enqueue/flush | User vault | `offline.*` events | No Core RTT on EndCommand |
| Core records | Full record + pool refs | Core ACL | **Never** in analytics sink | Engine truth |
| Command end | Normalized command name | Paid session | `command.used` | Derived from many events |
| Land trust | Land complete, wrong report | Paid session | `land.completed`, `land.wrong_reported` | Critical renewal signal |
| History / Echo UX | Panel open, compare, knife, seal | Paid session | `echo.*`, `history.panel.opened` | |
| Connect lifecycle | success, fail, disconnect | Paid session | `connect.*` | |
| Hey Doud local | `HeyDoodCoach` intent, status from memory | Voice unlock file | `doud.wake`, `doud.action`, `doud.status`, `doud.lesson` | **Consent gated** |
| Hey Doud vision | JPEG/PNG one-shot to `/api/dood/hey` | Ring + key | **Not stored** | `HeyDoodWorkContext` trimmed, not persisted |
| Local-only profile | `call_name` in `~/.esi/hey-dood.json` | Machine local | **Never sent** | `hey-dood.md` |
| Mic test | Whisper once locally | Local | Not in cloud corpus today | |
| Illustrator panel | Same Doud events where wired | Consent | Same allowlist | |
| Mist / share (when on) | Hashes, link bind | Feature ring | `mist.link_bind`, share.* | No mesh in Mist analytics |

### What sanitization enforces

`insertAnalyticsEvent` drops props named like `mesh`, `geometry`, `record_body`, `pool_bytes`, `entities`, `configuration`, and truncates long strings. Aligns with Gate 5.6 and `DOUD_AI_NEVER` in `new/esi/lib/doud/ai-fields.ts`.

---

## Named dataset products

Each product is a **deliberate export or training pack**, not "all tables."

### 1. **Chronicle Spatial Corpus** (Addo-primary)

| Field | Detail |
|-------|--------|
| **Purpose** | Teach spatial encoders and geometry-aware retrieval: evolution of shape and pose without shipping mesh in events. |
| **Contents** | Pool `content_hash` references, geometry descriptor shards (ORWD), bounds, record-linked delta summaries, branch topology, tip CAD hashes per Seal, optional CAS still embeddings (future). |
| **Privacy / consent** | Vault ACL; batch exports staff or contractual research ring; no public scrape. |
| **Gates** | Paid project; export job audited; no cross-org join without legal review. |
| **Never ship** | Raw mesh bytes in analytics; full `.3dm` in third-party training without separate consent; Speckle-class viewer as substitute for Land. |

### 2. **Doud Coach Corpus** (Egyir-primary)

| Field | Detail |
|-------|--------|
| **Purpose** | Better teacher: STT vocabulary, intent classification, mark placement, lesson quality, thumbs up/down. |
| **Contents** | Consent-gated `doud.*` events; structured lesson outcomes (lesson_id, host, action, mark nx/ny); staff red-team sessions (tier F); optional hashed utterances if policy opens. |
| **Privacy / consent** | Default **off** at install; `CONSENT_GATED_EVENTS` only after Yes. |
| **Gates** | `hey_dood` ring + paid plan + device lease for teacher route. |
| **Never ship** | Stored screenshots from `/api/dood/hey`; raw audio; raw transcripts in default pipeline (`DOUD_AI_NEVER`). |

### 3. **Studio Behavior Corpus** (product + shared)

| Field | Detail |
|-------|--------|
| **Purpose** | Understand what practitioners actually use: commands, workflows, Land frequency, renewal predictors. |
| **Contents** | `command.used`, session duration, connect/land/seal/branch events, tip_cad outcomes, renewal and activation admin metrics, beta engagement rollups. |
| **Privacy / consent** | Paid beta analytics (not UX-gated for core OOO events); aggregated dashboards for investors. |
| **Gates** | Authenticated ingest; allowlist only. |
| **Never ship** | Mesh or full record JSON in marketing or investor slides; cross-user content sale. |

### 4. **Evolution Sequence Pack** (Egyir advisory + Addo simulation)

| Field | Detail |
|-------|--------|
| **Purpose** | Sequences: command to moment label to Seal name to branch outcome for "what happened next" without geometry bytes. |
| **Contents** | De-identified timelines from Core export (tier E in hey-doud plan); L4 `record.memory` when present. |
| **Privacy / consent** | Staff batch job; per-vault or cohort opt-in for research. |
| **Gates** | Not on modeling hot path; async ETL only. |
| **Never ship** | Auto-Land or geometry rewrite from model output; Seal create that Lands. |

---

## Egyir vs Addo model families

| | **Egyir** (teacher) | **Addo** (geometry lab) |
|---|---------------------|-------------------------|
| **User-facing role** | Doud voice, lessons, marks, status from OOO memory, named commands | Internal and pro tools: explore alternatives, rank branches, spatial Q&A over **your** vault |
| **Typical inputs** | Utterance, optional one-frame vision (ephemeral), `HeyDoodWorkContext`, consent events | Descriptor + hash sequences, branch graph, Land outcomes, retrieval over Chronicle Spatial Corpus |
| **Typical outputs** | `speak`, steps, mark, `executes_geometry: false`; local intent class | Scores, suggested checkpoints, "what if" configs; **advisory** until explicit Land |
| **Hard locks** | Same as `hey-dood.md`: no geometry edits from teacher JSON | Never bypass `pull_configuration`; eval uses Land exactness tests |
| **Pilot inference** | `ESI_HEY_DOOD_*` OpenAI-compatible vision teacher | Commercial LLM + tools; Addo encoder **R&D** |

### Example routing (target)

```
User speech or typed ask
  -> Host: HeyDoodCoach (local, no HTTP on EndCommand)
  -> If command | status | chitchat: Egyir-local or no cloud
  -> If lesson: Egyir-cloud vision (/api/dood/hey) fast teacher model
  -> If "what if I fillet earlier" / branch exploration (future): Addo tool chain
       - RAG over Chronicle Spatial Corpus + Evolution Sequence Pack
       - Spatial encoder embeddings for nearest neighbor states
       - Reply + optional Egyir phrasing for spoken summary
  -> Analytics: consent-gated doud.* + always-allowed studio events (no mesh)
```

**Naming:** Egyir and Addo are **family** names (multiple model sizes and fine-tunes), not a single checkpoint. Fast vs deep teacher maps to Egyir tiers; geometry encoder and branch ranker map to Addo tiers.

---

## ML path (phased, no frontier from scratch)

| Phase | Focus | Data products | Model stack |
|-------|--------|---------------|-------------|
| **ML-0** (now) | Eval and locks | Golden utterances (`HeyDoodCoachTests`), staff vision fixtures | Regex coach + frontier teacher |
| **ML-1** (beta) | Logging under consent | Doud Coach Corpus tier D fields | Same teacher; richer `doud.lesson` props |
| **ML-2** | Intent | Doud Coach + synthetic | Small on-host classifier (Egyir) |
| **ML-3** | Mark helper | Doud Coach + staff labels | Egyir ranker over UI taxonomy |
| **ML-4** | OOO-aware coach | Evolution Sequence Pack | Egyir advisory; Addo retrieval |
| **ML-5** | Retrieval + tools | All corpora via ACL | Commercial LLM + OOO tool APIs (Land, history, pull hash) |
| **ML-6** | Fine-tunes | Consent cohort + staff sets | Egyir lesson model; Addo on descriptor sequences |
| **ML-7** | RL | Land trust, lesson completion, renewal | Reward = human labels + `land.wrong_reported` near zero |
| **ML-8** | Proprietary encoders | Chronicle Spatial Corpus at scale | Addo spatial encoder; optional small Egyir speech adapters |

Custom weights remain **post-pilot** unless a narrow on-host model (ML-2) ships earlier. Grok, Claude, GPT, etc. stay **inference providers** for Egyir cloud tiers unless we explicitly fine-tune with a separate legal track.

---

## Paid beta, consent, and analytics law

| Rule | Implementation |
|------|----------------|
| No free tier | Invite + Stripe before hosted Core path (`esi-paid-beta-launch.md`) |
| Renewal = belief | Track MRR, month-2/3 retention, activation |
| Land trust | `land.wrong_reported`; Gate 1F / 3.3 zero wrong landings |
| UX consent default off | Install prompt, `ux-consent.json`, `POST /api/doud/ux-consent` |
| Consent-gated events | `doud.wake`, `doud.action`, `doud.lesson`, `doud.status`, `esi.page` |
| Never in analytics | Mesh bytes, full records, vision screenshots, raw speech, lease secrets (`DOUD_AI_NEVER`) |
| Tip CAD in events | **Hash and outcome only** (`tip_cad.committed`, not file bytes) |
| Device lease | Long-lived session (Law 8); metadata for ops, not ML content by default |
| Admin transparency | Admin to AI data lists fields and opt-in counts |

---

## Engineering gaps (honest, Sep 2026)

Items referenced in plans or tables but **not fully collected or wired** yet:

| Gap | Listed as | Status in repo |
|-----|-----------|----------------|
| `doud.mark_wrong` lesson feedback | hey-doud-product-plan | **Not** in `ALLOWED_ANALYTICS_EVENTS` |
| Tier D lesson labels (lesson_id, mark, thumbs, utterance hash) | hey-doud-product-plan | Partial: `doud.lesson` fires with action string only |
| Tier E OOO sequence export job | hey-doud-product-plan | **Not implemented** |
| Hashed transcript storage for ML-1 | Open decision in hey-doud | Policy not closed; not stored |
| Esi Timeline mirror dual check | pilot-readiness Gate 4 | **Not wired** (doc status) |
| Analytics pipeline "not built" | pilot-readiness snapshot | **Partially built**: allowlist route + DB insert exist; cohort completeness unclear |
| L4 `record.memory` UX | L4 schema only | Thin capture, not a corpus yet |
| Addo spatial encoder product | This strategy | ORWD blobs and descriptor spec exist; **no** unified encoder training pipeline |
| Chronicle moment labels in bulk export | Evolution pack | Moments on host; no de-identified ETL |
| Cloud STT / neural TTS rings | hey-doud roadmap | Local Whisper default |
| Device lease fields in analytics | Catalog above | Table exists; not joined into ML features |
| Illustrator parity for all analytics | Studio corpus | Rhino-heavy today |

---

## References

- Teacher loop and locks: `ooo/docs/hey-dood.md`
- Hey Doud product phases: `ooo/docs/hey-doud-product-plan.md`
- Pilot ladder and analytics contract: `ooo/docs/pilot-knowledge-ladder.md`, `ooo/docs/pilot-readiness-tests.md`
- Paid beta: `ooo/docs/esi-paid-beta-launch.md`
- Consent and field catalog: `new/esi/lib/doud/ux-consent.ts`, `new/esi/lib/doud/ai-fields.ts`
- Analytics allowlist and ingest: `new/esi/lib/analytics/allowed-events.ts`, `new/esi/app/api/analytics/events/route.ts`
- Vision teacher: `new/esi/app/api/dood/hey/route.ts`
- ORWD training store: `new/esi/lib/db/ooo-orwd-training.ts`, `docs/ooo-orwd-pattern-learning.md`
- OOO laws (Land, Seal, modeling lag): `ooo/docs/ooo-laws.md`
