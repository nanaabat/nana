# ORWD pattern learning — start small (v0)

ORWD learns **per-vault** design habits from Echo chronicle — not from raw meshes, and **not** cross-user by default.

## v0 today: bigram on action tokens

```
Echo label sequence on one vault:
  Move → Extrude → Move → BooleanUnion
              │
              ▼
  Train: P(Extrude | Move), P(Move | Extrude), …
              │
              ▼
  Suggest: "Often next after move: extrude (67% on this vault)"
           evidence_record_ids: [rec_…]
```

| Piece | Path |
|-------|------|
| Tokenizer | `lib/ooo/orwd-pattern-tokens.ts` |
| Train + predict | `lib/ooo/orwd-pattern-train.ts` |
| Suggest API | `GET /api/projects/{id}/orwd/suggest` |
| Model inspect | `GET /api/projects/{id}/orwd/pattern-model` |

Training runs **on each request** from chronicle rows (≤128 moments). No GPU. No cross-vault data.

## Training store (Future-ready)

Persisted in Supabase so ORWD can grow beyond in-memory bigrams:

| Table | Purpose |
|-------|---------|
| `ooo_orwd_pattern_models` | Per-vault model versions (`orwd-pattern-v0-bigram`, …) + `model_json` |
| `ooo_orwd_training_blobs` | Content-addressed artifacts (inline JSON now; storage/CAS for embeddings later) |
| `ooo_orwd_training_examples` | Suggest/Land accept-reject examples for v3 ranking |

Migration: `supabase/migrations/20260710120000_ooo_orwd_training_store.sql`  
Helpers: `lib/db/ooo-orwd-training.ts`  
APIs write on `GET …/orwd/pattern-model` (default) and best-effort on `GET …/orwd/suggest`.

**Split:** geometry stays on OOO Core pool; ORWD training blobs stay on Esi. Never mix customer vaults without an explicit org consent product.

## Why start here

1. Validates Echo labels are rich enough to learn from  
2. Keeps evidence (`record_id`) on every learned suggestion  
3. Same Land gate — preview only  
4. Shows whether users have **sequential habits** before investing in embeddings  

## Roadmap (each step optional)

| Stage | Input | Model | When |
|-------|--------|-------|------|
| **v0 bigram** | Label tokens | Per-vault transition counts | **Now** |
| v1 | + `change_summary` classes | Bigram on MOVED/RESIZED/… | After Echo emits deltas reliably |
| v2 | Descriptor vectors | Embedding similarity (vault-scoped index) | When adapters ship G1 descriptors |
| v3 | Accept/reject on suggest | Fine-tune ranking from Land outcomes | After 2F trust data |

## What Echo must still improve

Learning quality rises with better Echo memory:

- Consistent `change_unit_label` on every record  
- `change_summary` / `spatial_delta` in chronicle payload  
- Geometry descriptors in record metadata (ADR-007)  

ML does not replace that corpus — it **reads** it.

## Privacy

v0 is **one vault, one user session**. No pooling across customers until an explicit org-level product decision.
