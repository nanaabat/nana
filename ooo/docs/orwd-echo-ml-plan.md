# ORWD × Echo ML Plan — Train from Echo, Embed in ORWD

**Question:** Can Echo create our ML models so we embed them in ORWD — but the data comes from Echo?

**Answer:** Yes. That is the intended architecture. Echo **produces the training corpus**; ORWD **trains, stores, and runs** per-vault models on Esi; geometry stays on OOO Core.

Related: [orwd-cad-suggestions.md](orwd-cad-suggestions.md) · [../new/esi/docs/ooo-orwd-pattern-learning.md](../new/esi/docs/ooo-orwd-pattern-learning.md)

---

## One-line architecture

```
Echo (capture)  →  training examples  →  ORWD model (Esi)  →  suggest + Land preview (Rhino)
     corpus              features              embed                 product
```

| Product | Role |
|---------|------|
| **Echo** | Dataset factory — every record is a labeled training row |
| **ORWD** | Model consumer — load vault model → CAD suggestions → human gate |
| **OOO Core** | Geometry truth — Land/replay; never used as Esi ML blob store |
| **Esi `ooo_orwd_*`** | Model weights, indexes, outcome examples |

No separate “AI product.” ORWD **is** Echo memory + learned patterns + forward travel.

---

## What Echo must emit (training features)

Each Echo record → one **training example** row:

| Field | Source | Used for |
|-------|--------|----------|
| `record_id` | Core | Evidence on every suggestion |
| `timeline_id`, `branch_kind` | Rhino sync | Main vs explore context |
| `change_unit_label` | Capture | v0 token sequences |
| `change_summary[]` | Adapter (ADR-007) | v1 class transitions |
| `spatial_delta`, `geometry_delta` | Record | v2 descriptor / delta replay |
| `tool` / `HostTool` | Connector | Filter suggest per host |
| `descriptor` fingerprint | Adapter G1 | v2 embedding index |
| Land accept/reject | ORWD UI (2F+) | v3 ranking labels |

**Rule:** Train on **metadata + deltas + descriptors**, not raw mesh blobs in Esi.

---

## Learning lanes (embed in ORWD)

| Lane | Model type | Trained from Echo | Embedded where | Rhino UX |
|------|------------|-------------------|----------------|----------|
| **v0 bigram** | Transition counts | Label tokens | `model_json` inline | Suggest list |
| **v1 change-summary** | Class bigrams | MOVED→CREATED… | `ooo_orwd_pattern_models` | CAD column in panel |
| **v2 embedding** | Vector index per vault | Descriptor fingerprints | `embedding_index` blob | “Similar past move” |
| **v3 outcome** | Ranker | Accept/reject + Land | `example_pack` | Better ordering |

Each lane **versioned per vault** (`orwd-pattern-v0-bigram`, …). Suggest API loads **active model** for `project_id` + `tool`.

---

## Training pipeline (planned jobs)

### Phase A — Online (shipped / shipping)

Trigger: chronicle ingest or `GET …/orwd/suggest`

1. Read `ooo_events` + Core record metadata for vault  
2. `trainOrwdVaultPatternModel()` (v0) / change-summary trainer (v1)  
3. `upsertOrwdPatternModel()` → `ooo_orwd_training_blobs` + `ooo_orwd_pattern_models`  
4. Return candidates with `evidence_record_ids`

**Pros:** No batch infra; always fresh.  
**Cons:** Re-trains on hot path until async job exists.

### Phase B — Async (next)

Trigger: after N new records or nightly cron

```
Echo submit_record
  → webhook / queue
  → train job (project_id, lane)
  → mark old model stale → publish new ready
```

Suggest reads **ready** model only; never blocks on train.

### Phase C — Outcome loop (2F+)

```
User selects suggest → Land preview → accept | reject
  → ooo_orwd_training_examples
  → v3 ranker retrain (vault-scoped)
```

---

## ORWD embed contract (Rhino)

Rhino never trains. It:

1. Syncs Echo → chronicle (already)  
2. `FetchOrwdSuggestAsync(project, branch, tool)`  
3. Shows candidates in History panel  
4. **Next:** row click → `LandService.ApplySpatial(evidence_record_id, previewOnly)` on explore  
5. **Later:** accept → commit new record on `tl_explore_*`

Model lives on **Esi**; Rhino is a thin client.

---

## Build order

```
Now     Echo G1 capture quality + chronicle sync (Rhino)
        v0 bigram train + persist (ooo_orwd_*)
        Suggest panel (Rhino)

Next    v1 change-summary trainer when deltas reliable
        Suggest → Land preview on explore (CAD output)

Then    Async retrain job
        v2 descriptor embedding index (optional off-the-shelf embedder)

Later   v3 outcome ranker from Land feedback
        Org-level index (explicit consent only)
```

---

## What we do NOT do

| Anti-pattern | Why |
|--------------|-----|
| Train on `.3dm` / pool meshes in Esi | Storage + privacy; use descriptors |
| LLM as source of truth | No `record_id` evidence |
| One global model across all customers | Breaks vault trust; org SKU only with consent |
| Auto-apply on main | ORWD stance; explore + Land gate |

Optional LLM **on top** only narrates suggestions that already have Echo evidence.

---

## Success metrics (per lane)

| Lane | “It works” when |
|------|-----------------|
| v0 | Users say “yeah, that’s my usual next command” |
| v1 | Suggestions match **change class**, not just command name |
| v2 | “Similar to iteration B” finds the right past moment |
| v3 | Accepted suggests ↑; rejected ↓; main never drifts |

---

## Summary

**Yes — Echo creates the ML training data; ORWD embeds the models.**

Echo = labeled timeline of design decisions.  
ORWD = train per vault → store on Esi → suggest with evidence → forward explore → Land.

Start with v0/v1 (no GPU). Add embeddings and outcome learning only when Echo fields are rich enough to justify them.
