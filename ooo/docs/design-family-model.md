# Design Family Model — Branching, Merging, and CAD Identity

Planning document for OOO’s timeline and entity model. Uses a **family / relationship** vocabulary to describe how design lines fork, merge, share geometry, and preserve object identity in CAD.

**Status:** Planning only — not implemented.  
**Related:** [Architecture](architecture.md), [Storage](storage.md), [MEMORY_USE_CASES](../connectors/ooo-for-rhino/docs/MEMORY_USE_CASES.md), Rhino `BranchService` / `BranchRegistry`.

---

## One sentence

**OOO memory = a DAG of design moments (timelines + records) replayed over a persistent graph of CAD objects (node DNA + relations), where branching is childbirth, merge is marriage, explore is separation, and shared blocks are custody.**

---

## Two graphs, not one

CAD history needs **two linked structures**:

```
┌─────────────────────────────────────────────────────────────────┐
│  HISTORY DAG — "who lived when"                                   │
│  Record → predecessor → Record                                    │
│  timeline_id = which design line owns branch-only rows          │
└───────────────────────────┬─────────────────────────────────────┘
                            │ deltas replay onto
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│  ENTITY GRAPH — "DNA and custody"                               │
│  NodeId, relations (instances, split_from, merged_into, …)      │
└─────────────────────────────────────────────────────────────────┘
```

| Layer | Question it answers | OOO today |
|-------|---------------------|-----------|
| **History DAG** | What happened, in what order, on which design line? | Records + `predecessors[]` + `timeline_id` + per-timeline heads |
| **Entity graph** | What things exist, how are they related, who shares them? | `node_id` + `Configuration` + `RelationKind` (partial) |

Branching, marriage, and divorce live mostly in the **history DAG**. Adoption, custody, and DNA live mostly in the **entity graph**. **Merge** is where both meet.

---

## What exists in Core today

The store already implements a **Git-like DAG**:

| Concept | OOO field / mechanism |
|---------|----------------------|
| Commit | `Record` — one atomic design moment |
| Branch ref | `timeline_id` + timeline head pointer |
| Parent link | `predecessors[]` (single parent today) |
| Ancestry | Walk predecessors from head; **crosses timeline boundaries** so a child inherits shared history through the fork |
| Trunk untouched | Fork creates new timeline; parent head unchanged until explicit rewrite or merge |

See `ooo-store` `list_timeline`: a branch’s first record points its predecessor at the fork on the parent line, so replay inherits everything up to that point without copying.

Rhino adds **BranchRegistry** (local `branches.json`): friendly names + `fork_record_id`. It does **not** yet store `parent_timeline_id` explicitly.

### Current product gap (Rhino UX)

`BranchService` is **main-centric**:

- “Later records” = only rows on `tl_main` after the fork.
- Merge replay source = main’s future, even when viewing another branch.

Core can already do **branch-from-branch** (new `timeline_id`, predecessor = fork row on any line). The fix (Phase A, later) is policy + UI: **parent = active timeline**, not always main.

---

## Uniform inheritance at arbitrary depth (planning principle)

**Rule:** Inheritance uses **one method at every generation**. There is no special case for main, child, grandchild, or great-grandchild. Depth is unbounded in principle (main → child → grandchild → great-grandchild → …).

### The single inheritance law

Every timeline `T` (except genesis root) has exactly one **parent timeline** `P` and one **fork record** `F` on `P`:

```
Timeline T inherits:
  (1) Full history of P from genesis through F  (shared prefix)
  (2) Plus only records whose timeline_id = T   (own suffix)
```

**Child** is `T` with `P = tl_main`.  
**Grandchild** is `T` with `P = tl_child`.  
**Great-grandchild** is `T` with `P = tl_grandchild`.  
Same law; only `P` and `F` change.

### Branching at every stage

A designer may fork **from any record on any active timeline** — main or any descendant line:

| You are on | You may branch at | New line becomes |
|------------|-------------------|------------------|
| Main | Any past or head row | Child of main |
| Child | Any past or head row | Grandchild (parent = child) |
| Grandchild | Any past or head row | Great-grandchild |
| Generation N | Any past or head row | Generation N+1 |

Past-edit options (**StayOnParent**, **BranchMerge**, **BranchExplore**, future **Marriage**) apply at **every** stage, with **parent = the timeline you are on**, not hardcoded `tl_main`.

### Recursive ancestry (target)

History display, land, pull, merge replay, and stitch all use the **same recursive resolver**:

```
function shared_prefix(timeline T):
  family = TimelineFamily[T]
  if family.parent_timeline_id is null:
    return walk_predecessors(head(T)) on T only   // tl_main root

  parent_hist = shared_prefix(family.parent_timeline_id)
              + branch_only_suffix(family.parent_timeline_id)
  // Prefix = parent history through fork_record_id (inclusive)
  return parent_hist through family.fork_record_id

function full_history(timeline T):
  return shared_prefix(T) + branch_only_records(T after fork)
```

**Land / pull at record R on timeline T:**

```
function resolve_pull_timeline(T, R):
  if R is branch-local to T:
    return T
  else if R belongs to ancestor timeline A:
    return A                    // walk up family chain — NOT always tl_main
  else:
    return T

function configuration_at(T, R):
  if needs_fork_merge(T, R):
    fork = TimelineFamily[T].fork_record_id
    parent = TimelineFamily[T].parent_timeline_id
    base = configuration_at(parent, fork)   // recursive: grandchild gets child state at fork
    branch = pull(T, R)
    return merge(base, branch)
```

**Past-edit on timeline T at fork F:**

```
parent_head = head(TimelineFamily[T].parent_timeline_id)   // or T itself if rewriting in place
later_count = count_records_on(T, after=F, until=head(T))
replay_source_timeline = T   // when staying on T
replay_source_timeline = T   // when new child; replay T's future onto child
```

One algorithm. **Main is generation 0**, not a different species.

### Depth example (four generations)

```
tl_main:     genesis ── A ── B ── C                    (head C)
                    │
tl_v1:             └── fork@B ── D ── E               (head E)     [child]
                              │
tl_v2:                         └── fork@D ── F         (head F)     [grandchild]
                                        │
tl_v3:                                   └── fork@F ── G             (head G)     [great-grandchild]
```

| Timeline | Inherits (prefix) | Own records |
|----------|-------------------|-------------|
| `tl_v1` | `genesis → A → B` | `D → E` |
| `tl_v2` | `genesis → A → B → D` | `F` |
| `tl_v3` | `genesis → A → B → D → F` | `G` |

Great-grandchild `G` must land with geometry from **F’s line through D and B**, not by re-stitching from main alone and dropping `D`/`F`.

### What we have vs what we aim (by generation)

| Generation | Core predecessor walk | Rhino history / land / merge |
|------------|----------------------|------------------------------|
| **0 — main** | Full chain | OK |
| **1 — child of main** | Inherits main through fork | Mostly OK (tuned for `P = tl_main`) |
| **2 — grandchild** | Can inherit if `pred` links correctly | **Broken** — stitch/land assume fork on main |
| **3+ — great-grandchild…** | Same walk in theory | **Broken** — same main-centric shortcuts compound |

**Diagnosis:** Storage is a true DAG; Rhino collapses every branch’s ancestry to **main as the only parent**. Deeper generations lose intermediate parents’ branch-only work in history, land, and merge.

### Design constraints (non-negotiable for inheritance)

1. **No depth limit** — data structures and APIs must not assume max two levels.
2. **Same fork contract at every level** — new `timeline_id`, first branch record’s `predecessor = fork_on_parent`, `TimelineFamily.parent_timeline_id = active_timeline`.
3. **No “main shortcut”** — resolve parent via `TimelineFamily`, walk up until `parent is null`.
4. **Branching is symmetric** — any timeline with a head can spawn children; `tl_main` is convention, not a capability gate.
5. **Merge is local** — marriage merges **child → immediate parent**; chaining merges walks up one generation at a time (grandchild → child → main if desired).

### Anti-patterns to remove (when implementing)

| Anti-pattern (today) | Replacement (target) |
|----------------------|------------------------|
| `GetHistoryAsync(project, "tl_main")` for all stitch | `GetHistoryAsync(project, parent_timeline_id)` |
| `PullConfiguration(..., fork, timeline: "tl_main")` | `PullConfiguration(..., fork, timeline: parent_timeline_id)` |
| `CountLaterOnMain(...)` | `CountLaterOn(timeline_id, fork, head)` |
| `ReplayMainFuture(...)` | `ReplayParentFuture(parent_timeline, ...)` |
| BranchRegistry without `parent_timeline_id` | Required field on every non-root timeline |

---

## Current vs target — structure summary

**Now (implicit star topology — every branch points at main)**

```
                    tl_main
                   /   |   \
              tl_child  tl_b  tl_c    (fork ids stored; parent assumed main)
```

**Aim (tree / forest — arbitrary depth)**

```
tl_main
 ├── tl_child_a
 │    ├── tl_grandchild_a1
 │    │    └── tl_great_a1a
 │    └── tl_grandchild_a2
 └── tl_child_b
      └── tl_grandchild_b1
```

Each edge: `{ parent_timeline_id, fork_record_id }`. Inheritance is **identical** on every edge.

---

## Metaphor → structure → CAD

| Metaphor | Structural concept | CAD behavior | OOO today | Planned |
|----------|-------------------|--------------|-----------|---------|
| **DNA** | Stable `NodeId` | Object keeps identity through move, trim, copy, layer change | `node_*` at first sight; reshape keeps same node | Formal **Lineage** (birth/death record, `derived_from` for copies) |
| **Children** | New timeline forked at record T | Alt design inherits geometry up to T, then diverges | Core: yes. UI: main-centric | Parent = **active timeline** |
| **Grandkids** | Fork from a child timeline | Experiment on top of an experiment | Core: walk only | Same law as child; `parent = child` |
| **Great-grandkids+** | Fork from any descendant | Same as above, unbounded depth | Core: walk only; Rhino breaks | **No new rules** — recursive `TimelineFamily` |
| **Marriage** | Merge two heads into one line | Fold branch work back into main or parent branch | Partial: replay/rebase on one chain | Explicit **MergeBack** + conflict policy |
| **Divorce** | Split without merge | Two lines continue independently | Implicit: second timeline exists | Timeline `status: active \| archived \| merged` |
| **Side chick** | Experimental branch, no replay | Risky option; main direction untouched | `BranchExplore` | Same; clearer UX label (“Experimental”) |
| **Adoption** | External node enters project | Block, file, scan, external model joins family | Paste/create mints nodes; no cross-project link | **Adoption record** with external `source_ref` |
| **Custody** | Shared dependency | Two branches depend on same block, layer, or ref | Same `node_id` in both replays | **Custody graph**; merge conflicts when both moved shared DNA |

---

## History DAG — family tree of design lines

Each **timeline** is a **line of descent**. Each **record** is a **life event**.

```
Genesis (tl_main)
    │
    ├── Main: Move → Gumball → Cap  (head of main)
    │
    └── Fork at Gumball
            │
            ├── Child "alt facade": edit → trim  (head of child)
            │       │
            │       └── Grandchild: wild option
            │
            └── (Side path: never merged — archived)
```

### Edges and pointers

| Field | Family reading |
|-------|----------------|
| `predecessor` | Parent of this moment (biological parent of the event) |
| `timeline_id` | Which household owns branch-only events |
| `head(timeline)` | Where that line lives **now** |

### Operations (target vocabulary)

| Operation | Family name | Effect |
|-----------|-------------|--------|
| Append at head | Daily work | New record on same timeline |
| Past edit + replay on same line | Rewrite family history | **StayOnParent** (generalized StayOnMain) |
| Fork + replay parent future | Child with inherited schedule | **BranchMerge** |
| Fork only | Side path / side chick | **BranchExplore** |
| Promote child head → parent | **Marriage** | New parent head; child may archive |
| Fork from any descendant | **Nth-generation child** | `parent_timeline_id = active`; same inheritance law |
| Stop using a branch | **Divorce / separation** | Archive timeline; parent unchanged |
| Old tip after rewrite | **Estranged branch** | Stays in log; no longer head |

### Marriage ≠ BranchMerge at birth

| | BranchMerge (today) | Marriage (planned) |
|--|---------------------|-------------------|
| When | At fork time | When user is ready |
| Parent future | Replay immediately onto child | Parent unchanged until merge |
| CAD intent | “Try alt but keep the rest of the project schedule” | “Explore freely, then fold in when happy” |

---

## Entity graph — DNA, adoption, custody

### DNA (object identity)

Every durable thing gets a `NodeId` that outlives:

- Rhino GUID changes (Land rebuild)
- Move, rotate, scale
- Reshape (new pool geometry, same node)
- Copy (spawn new node with relation to source — policy TBD)

**Planned lineage record:**

```
NodeLineage {
  node_id:        "node_01H..."
  birth_record:   "rec_..."           // FirstSeen
  death_record:   Option<rec>         // Removed at trim/boolean/delete
  derived_from:   Option<node_id>     // Copy / Mirror / Array source
  native_refs:    { "rhino": "..." }  // Hint for connector; not authority
}
```

Rhino GUID is a **custody handoff**, not DNA. Land remaps GUID → same node.

See ADR [001-node-id-ownership](decisions/001-node-id-ownership.md).

### Adoption (imported geometry)

An adoption is a record **class**, not only a create:

```
AdoptionEvent {
  adopted_node_id:   node_id
  source_kind:       block | file | scan | external_project
  source_ref:        path | block_name | project_id + node_id
  at_record:         rec_id
}
```

CAD examples: Insert block, LinkAndEmbed, scan mesh, paste from another `.3dm`. The project **accepts** foreign geometry into the family.

### Custody (shared references)

Two branches **share custody** when replayed configuration includes the same `node_id` — especially block definitions, layers, shared refs.

```
CustodyLink {
  node_id:      node_id
  timelines:    [tl_main, tl_alt]
  relation:     block_def | layer | instance | material
  last_writer:  (timeline, record) per branch
}
```

At **marriage**, if both branches moved the same wall: whose pose wins, or conflict UI?

**Conflict types (future UX):**

| Conflict | Resolution options |
|----------|-------------------|
| Same node, both moved | Keep parent / keep child / manual |
| Child removed, parent still has | Directional death policy |
| Child created new nodes | Adopt into parent (typically always) |
| Both reshaped same node | Keep parent shape / child shape / inspect |

`RelationKind` already includes `split_from`, `merged_into`, `instances`, `references` — custody and marriage can extend this channel (ADR [004-parametric-relations](decisions/004-parametric-relations.md)).

---

## Marriage as a first-class operation (target)

Today, “merge” ≈ **replay + rebase** deltas onto one chain (spatial moves rebased onto fork edit).

Target **Marriage** record:

```
Marriage {
  parent_timeline:      tl_main | tl_parent_branch
  child_timeline:       tl_alt
  parent_head_before:   rec_id
  child_head:           rec_id
  strategy:             rebase_child_onto_parent
                      | rebase_parent_onto_child
                      | manual_resolve(conflicts[])
  result_head:          rec_id    // on parent_timeline
  child_status:         archived | merged
}
```

Spatial **rebase** (already started in `MergeReplayService`): for each replayed move, apply the source record’s delta onto the **current** pose at chain head, not stale absolute matrices from the old line.

---

## Scenario playbook

| Scenario | Timeline ops | Entity ops |
|----------|--------------|------------|
| **Side chick** | Fork explore; never merge | Independent nodes on child; shared DNA only before fork |
| **Divorce** | Child `status: active`; parent ignores | Shared nodes before fork stay shared; deltas diverge after |
| **Grandchild** | `parent_timeline_id = child` | Recursive prefix — same as child law |
| **Nth descendant** | `parent = immediate ancestor` | No depth-specific code paths |
| **Remarriage** | Merge child₂ → child₁, then child₁ → main | Chain of Marriage records |
| **Adoption** | Create/adopt record on active timeline | New node + external `source_ref` |
| **Custody fight** | Two active branches | Same block def / layer; merge needs conflict rules |

---

## Timeline family register (planned metadata)

Extend Rhino `BranchRegistry` and eventually Core:

```
TimelineFamily {
  timeline_id:         tl_...
  display_name:        "alt facade"
  parent_timeline_id:  tl_main | tl_other | null
  fork_record_id:      rec_...        // where this line split
  fork_kind:           explore | merge_future | rewrite_parent
  status:              active | archived | merged_into(parent)
  merged_at_record:    Option<rec_id> // marriage certificate
}
```

This is the **family register** — an explicit tree. Every non-root node has one parent; depth is unbounded; inheritance rules do not vary by generation.

---

## Inheritance checklist (acceptance criteria for Phase A+)

When implementation begins, every generation must pass the same tests:

1. **History** — Timeline `T` lists `parent prefix through fork` + `T-only suffix`.
2. **Land at head(T)** — Viewport shows fork state from **parent** merged with all `T-only` edits (recursively).
3. **Land at fork on T** — Matches land at same record on parent (shared moment).
4. **Past edit on T** — Prompt uses **T’s** later records, not main’s.
5. **BranchMerge from T** — New child `T'` replays **T’s** future onto `T'`, rebased.
6. **Branch from T at any row** — Creates `T_child` with `parent_timeline_id = T`.
7. **Depth regression** — Self-test includes main → child → grandchild → great-grandchild chain; same invariants at each level.

---

## Current Rhino options (MVP) vs target

| # | Rhino prompt (today) | Family reading | Generalized target |
|---|----------------------|----------------|-------------------|
| 1 | StayOnMain | Rewrite trunk + replay future | **StayOnParent** (any active timeline) |
| 2 | BranchMerge | Child + replay **main** future | Child + replay **parent** future |
| 3 | BranchExplore | Side path; no replay | Same |
| 4 | *(not built)* | Marriage / merge back | **OooMergeBranch** when child is done |

---

## Implementation sequencing

| Phase | Scope | Delivers |
|-------|-------|----------|
| **A — Uniform inheritance** | Replace main-centric stitch, land, pull, past-edit, replay with **parent-relative** APIs; add `parent_timeline_id`; depth-N self-test | Child, grandchild, great-grandchild behave identically |
| **B — Marriage** | Explicit merge-back command (child → immediate parent only) | Side path → work → marry one generation up |
| **C — Custody** | Shared block/layer tracking | Merge conflict detection at any depth |
| **D — Adoption** | External refs, cross-project | Blocks/scans as first-class lineage |
| **E — Family UI** | Timeline tree (unbounded), status labels | Navigate any generation |

Phase A does not require new Core record schema — same DAG, **one recursive policy** replacing main shortcuts.

---

## Mapping to Git (for implementers)

| Git / GitHub | OOO Design Family |
|--------------|-------------------|
| Commit | Record |
| Branch | Timeline |
| Merge commit | Marriage record + replay/rebase |
| Rebase | Merge replay with spatial delta rebase |
| Feature branch | Child / side chick |
| `main` | `tl_main` (convention, not a hard limit) |
| Cherry-pick | *(future)* single record onto another line |

---

## Open design questions

1. **Multi-parent records** — True “blended marriage” (two predecessors) vs replay-only merge?
2. **Copy DNA** — Same `node_id` vs new node + `derived_from` for Mirror/Copy?
3. **Block definitions** — One node per def, instances as relations — custody model for defs edited on two branches?
4. **Promote branch to main** — Rename head timeline vs copy merge into `tl_main`?
5. **Archived branches** — Hide from dropdown vs read-only history?
6. **Depth limits (product)** — Soft UI cap (e.g. warn at 10 levels) vs no cap? Data model has no cap.

Next deep-dive candidate: **Marriage conflicts on shared nodes** (two branches both moved the same extrusion) — drives both data structure and UX.

---

## References

- Core timeline walk: `crates/ooo-store/src/record_log.rs`
- Replay apply: `crates/ooo-replay/src/apply.rs`
- Relation kinds: `crates/ooo-types/src/ids.rs`
- Rhino branching: `connectors/ooo-for-rhino/src/Ooo.Rhino/BranchService.cs`, `BranchRegistry.cs`, `MergeReplayService.cs`
