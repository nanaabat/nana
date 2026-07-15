# Trace model

Trace is an **independent OOO product SKU** (`trace`). It can run Solo or in any Pair / Trio / Quartet / All combo with Echo, ORWD, Mist, and Inum. It is not a CAD file and not Knife.

Related: [ADR-017](decisions/017-trace-paper-overlay.md) · [trace-host-adapter.md](trace-host-adapter.md) · [glossary](glossary.md)

---

## One sentence

**Trace is a pad of translucent pages: you flip through them, pages below stay dim, you draft on the focus page, and you Carry forward when a dim page should become part of the work above.**

---

## Feel (trace paper)

```
  ┌─────────────────────┐  ← focus page (Working): full ink, editable
  │  new massing        │
  ├─────────────────────┤
  │  site plan (dim)    │  ← underlay: visible, not editable
  ├─────────────────────┤
  │  context (dimmer)   │
  └─────────────────────┘
```

| Verb | User feeling |
|------|----------------|
| **Push** | Lay a new blank sheet on top (classic trace paper). |
| **Flip** | Turn the pad to another page (change focus). |
| **Dim** | Pages below focus stay faded until you choose otherwise. |
| **Carry forward** | Promote geometry from a dim page into the focus page. |
| **Compare** | Separate Echo (or combo) verb: Looking vs Working side labels. Trace does not replace Compare. |

---

## Glossary

| Term | Meaning | Not |
|------|---------|-----|
| **Trace** | Product SKU / host model (`trace`) | A `.3dm` file (**Sheet**) |
| **Page** | One sheet in the Trace pad (stack entry) | Knife window |
| **Focus** | The page you are on (editable when Trace is active) | Compare Looking pane |
| **Dim page** | Any page below focus: visible, faded, read-only | Deleted history |
| **Carry forward** | Bake / promote from a dim page into focus | Zip / Fork |
| **Looking source** | Where a page’s geometry comes from (record, tip, hashes, blank) | A new vault |

Do **not** use “trace” for chronology (use Record, Chronicle, Timeline).  
Do **not** reuse Sheet / Knife vocabulary for Trace chrome.

---

## Independence

| Solo Trace | Trace + Echo | Trace + Mist | Trace + ORWD |
|------------|--------------|--------------|--------------|
| Blank pages + hash/tip sources you already have | Moments / Seals as page sources | Shared vault; pad still per Working sheet | Suggest while tracing |

Trace does **not** require Echo. Echo makes Moment/Seal sources rich. Mist shares the vault; it does not own the pad.

---

## Hierarchy

```
Vault (project_id)
  └── Working Sheet (host file)
        └── Trace pad (stack)
              ├── Page 0 (bottom, oldest underlay)
              ├── Page 1 …
              └── Page N (top) ← default focus after Push
```

---

## Looking source (V1)

| Kind | Payload | Notes |
|------|---------|-------|
| `blank` | none | New Push; host drafts fresh |
| `record` | `sheet_id` + `record_id` | Needs Echo (or any chronicle) |
| `seal` | `sheet_id` + `seal_id` | Needs Echo |
| `sheet_tip` | sibling `sheet_id` | Tip of another sheet |
| `hashes` | `content_hashes[]` | Advanced / tests |

---

## Trace pad (Core shape)

Scoped to `(project_id, working_sheet_id)`:

```json
{
  "working_sheet_id": "sheet_massing",
  "focus_index": 2,
  "pages": [
    {
      "page_id": "trp_…",
      "label": "Context",
      "visible": true,
      "opacity": 0.25,
      "carried_forward": false,
      "source": { "kind": "sheet_tip", "sheet_id": "sheet_context" }
    },
    {
      "page_id": "trp_…",
      "label": "Site",
      "visible": true,
      "opacity": 0.35,
      "carried_forward": false,
      "source": { "kind": "record", "sheet_id": "sheet_massing", "record_id": "rec_…" }
    },
    {
      "page_id": "trp_…",
      "label": "Working",
      "visible": true,
      "opacity": 1.0,
      "carried_forward": false,
      "source": { "kind": "blank" }
    }
  ]
}
```

### Dim rule (host)

For each page index `i`:

- `i < focus_index` → **dim** (use page `opacity`, non-selectable)
- `i == focus_index` → **focus** (full strength, editable)
- `i > focus_index` → folded / hidden until Flip brings them back (optional chrome)

### Carry forward

`POST .../trace-stack/carry-forward` with `from_page_id`:

1. Core marks that page `carried_forward: true` (intent + audit).
2. Host realizes Looking source and bakes into the **focus** page geometry (pool-first).
3. Dim page can stay as faded reference or hide (host preference).

Analytics: page ids + kinds only. Never mesh bytes.

---

## Capability + gating

| Gate | Value |
|------|--------|
| SKU | `trace` |
| Capability | `trace_overlay` |
| Module | `OOO-TRACE-1` |
| Feature ring | `trace_overlay` |
| Local | `OOO_TRACE=1` or `trace-setup.json` |
| Session | `session.trace.overlay_enabled` |

---

## Stack (system)

```
Host (Rhino first)
  └─ Trace Host Adapter
       ├─ Pad chrome (Push / Flip / Carry)
       ├─ Dim display conduit
       └─ OOO Connector
            └─ Core  /v1/.../sheets/{sheet}/trace-stack
                 + /flip  + /push  + /carry-forward

Esi: SKU · combos · ring · session.trace
```

---

## Phased delivery

| Phase | Delivers | Status |
|-------|----------|--------|
| **A** | Pad model + Core push/flip/carry; Rhino commands; dim ghosts from pool; carry creates in chronicle | Shipped |
| **B** | Ghost polish + History Trace chrome (pad row + status); carry when geometry already on Working (mark only); pad persists in Core `/data` | Shipped |
| **C** | Trace + Compare together (ghosts survive Land while Looking); multi-look (Trace pages in the Look dropdown) | Shipped |
| **C+** | Custody highlights | Open |

---

## Calm UX rules

1. Beginners: Push a page, Flip between two, Carry once. Stacks grow later.
2. Dim pages are never the selection set.
3. Compare stays available beside Trace (combo with Echo).
4. Knife = new window. Trace = same viewport pad.
5. No em dashes in product copy.
