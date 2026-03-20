# Esi MVP â€” Lanes, tags, and lineage data model (planning)

**Status:** Planning only.  
**Purpose:** Define the data model for separating creative streams inside one project, labeling states clearly, and preserving relationships between states over time.

**Related:** `esi-mvp-from-project-init-to-memory-and-branches.md`, `esi-mvp-project-timeline-security-and-sync.md`, `esi-mvp-workflows-and-algorithms-detailed-plan.md`, `esi-mvp-web-ui-state-machine.md`, `esi-mvp-sync-client-state-machine.md`.

---

## 1. Why this doc exists

We already know one project may contain multiple kinds of work:

- 3D model work
- 2D drawing / graphic work
- presentation / deck work

If all states live in one flat list with no structure, the timeline becomes hard to read.  
We need a model that answers:

1. What stream does this state belong to?
2. What kind of work is this?
3. Did this state come from another state?

This doc separates three concepts:

- **Lane** = primary stream inside a project
- **Tag** = flexible labels for filtering and meaning
- **Lineage** = relationships between states over time

---

## 2. Core definitions

| Concept | Meaning | Example |
|--------|---------|---------|
| **Lane** | The main stream a state belongs to | `model`, `drawings`, `presentation` |
| **Tag** | Flexible descriptors on top of lane | `midreview`, `client`, `diagram`, `exported` |
| **Lineage** | Relationship from one state to another | `derived_from`, `continues`, `restores` |

### Important distinction

- **Lane** is structural.
- **Tag** is descriptive.
- **Lineage** is historical / relational.

These should not be collapsed into one field.

---

## 3. MVP recommendation

### Phase 1 recommendation

Use the simplest model that still supports real creative workflows:

1. **One primary lane per state**  
2. **Zero or more tags per state**  
3. **Optional parent / source state reference** for lineage

This gives enough power for:

- architect POC
- filters in timeline
- future sync defaults
- eventual graph or branch UI

without forcing a full Git-like branch system in MVP.

---

## 4. Proposed schema direction

## 4.1 `states`

Add or plan for:

| Field | Type | Meaning |
|------|------|---------|
| `lane_key` | text nullable | Main lane for the state |
| `parent_state_id` | uuid nullable | Direct prior / source state |
| `lineage_type` | text nullable | Why this state points to parent |

Recommended `lineage_type` values:

- `continues`
- `derived_from`
- `restores`
- `forks_from`

### Meaning

- `lane_key` answers: *which stream is this in?*
- `parent_state_id` answers: *what did this come from?*
- `lineage_type` answers: *what kind of relationship is that?*

## 4.2 `state_tags` (or JSON tags later)

Recommended normalized shape:

| Field | Type |
|------|------|
| `state_id` | uuid |
| `tag_key` | text |

MVP alternative:

- store tags as `text[]`

Recommendation:

- **Phase 1** can use `text[]` if speed matters
- normalized `state_tags` is cleaner if filtering / analytics will grow quickly

## 4.3 `project_lanes`

Optional but recommended once lanes become configurable:

| Field | Type | Meaning |
|------|------|---------|
| `id` | uuid |
| `project_id` | uuid |
| `lane_key` | text |
| `label` | text |
| `sort_order` | int |
| `color_token` | text nullable |
| `default_for_source` | text nullable |

This allows:

- architect template creates `model`, `drawings`, `presentation`
- fashion template creates different lanes
- sync client can default a folder to a lane

---

## 5. Data model options

### Option A â€” single enum lane on `states`

**Shape**

- `states.lane_key`

**Pros**

- Fastest to build
- Easy filter chips
- Enough for architect POC

**Cons**

- Hard-coded vocabulary
- Weak for custom disciplines
- No lane ordering / labels per project

### Option B â€” per-project lanes table + foreign key on state

**Shape**

- `project_lanes`
- `states.lane_id`

**Pros**

- Best long-term flexibility
- Different projects can use different lane sets
- Better UI metadata

**Cons**

- More schema and setup work
- More UI to create/edit lanes

### Option C â€” no lane, tags only

**Pros**

- Very flexible
- Low schema cost

**Cons**

- Weak structure
- Poor default experience
- Harder to answer â€œwhich stream is this?â€

### Recommendation

- **Phase 1:** `states.lane_key` + optional tags + optional `parent_state_id`
- **Phase 1.5 / 2:** migrate to `project_lanes` if users need custom streams

---

## 6. Timeline behavior model

### Default view

- Timeline is still one ordered list of states
- Each item may show:
  - lane badge
  - tags
  - optional â€œderived from Xâ€ note

### Filtering

- `All`
- `Model`
- `Drawings`
- `Presentation`
- later: custom lanes

### Lineage display

At MVP, lineage can be shown simply:

- `Derived from Model v2`
- `Continues previous drawing state`
- `Restored from Presentation v4`

This can remain lightweight even before a full graph view exists.

---

## 7. Algorithm rules

## 7.1 Lane assignment on commit

```text
IF user chose lane explicitly:
  use chosen lane
ELSE IF project has default lane for this context:
  use default lane
ELSE:
  lane = null
```

## 7.2 Tag assignment

```text
tags = user_selected_tags + system_tags(optional later)
dedupe(tags)
normalize_to_lowercase_slug(tags)
```

Examples:

- `client-review`
- `diagram`
- `final`

## 7.3 Lineage assignment

```text
IF user selected a source state:
  parent_state_id = selected_state
  lineage_type = chosen_relationship
ELSE:
  parent_state_id = null
  lineage_type = null
```

### Default lineage suggestion

For MVP, do **not** require lineage every time.  
Only suggest it when it adds clarity:

- first Illustrator state after Rhino state
- restore operation
- explicit fork / alternate direction

---

## 8. Architect POC mapped to the model

Project: `Pavilion 2026`

| State | Lane | Tags | Parent | Lineage |
|------|------|------|--------|--------|
| Rhino v1 | `model` | `concept` | null | null |
| Rhino v2 | `model` | `iteration` | Rhino v1 | `continues` |
| AI plans v1 | `drawings` | `diagram` | Rhino v2 | `derived_from` |
| InDesign midreview | `presentation` | `client-review` | AI plans v1 | `derived_from` |

This is enough structure to say:

- what each state is
- where it belongs
- what it came from

without building full branching yet.

---

## 9. Other creatives

This model should not be architecture-specific.

Examples:

| Discipline | Lane examples |
|-----------|---------------|
| Fashion | `sketch`, `cad`, `tech-pack`, `lookbook` |
| Motion | `storyboard`, `animatic`, `edit`, `deliverable` |
| Brand | `strategy`, `identity`, `guidelines`, `presentation` |

That is why lane should be a project concept, not a file-extension concept.

---

## 10. UI implications

### Web commit modal

Optional fields:

- lane selector
- tags input
- source-state picker

Keep these under â€œMore contextâ€ if needed so first commit stays simple.

### Timeline card

Recommended visual structure:

- commit message
- timestamp
- file info
- lane badge
- tags row
- lineage hint (if present)

### Sync client

Potential later defaults:

- folder maps to default lane
- commit tray can suggest previous lane
- source-state remains optional and likely web-only first

---

## 11. What not to do yet

Avoid in MVP:

- true merge mechanics
- multiple parents per state
- full graph editor
- mandatory tags
- mandatory lineage for every commit

These add complexity before the core memory flow is proven.

---

## 12. Recommended build sequence

1. Add `lane_key` to state model
2. Add lane filter UI on timeline
3. Add optional `parent_state_id` + `lineage_type`
4. Add tags
5. Add `project_lanes` when custom templates demand it

---

## 13. Summary

The cleanest planning model is:

- **lane** = main stream
- **tags** = flexible labels
- **lineage** = how one state relates to another

That gives enough structure for 3D â†’ 2D â†’ presentation workflows, without prematurely building full Git-style branches.

