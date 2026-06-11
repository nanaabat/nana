# Vision

## The Problem

Design is iterative, branching, and collaborative. A building passes through schematic design, design development, construction documents, and countless option studies along the way. Every step involves decisions — material choices, spatial moves, structural tradeoffs — made by people, often across tools, often months apart.

Today, that evolution is trapped:

- **In files.** A `.rvt` or `.3dm` is a container, not a memory. Open it and you see the current state. The path that led here is gone.
- **In people's heads.** "Why did we move the stair?" lives in someone's memory, a Slack thread, or nowhere at all.
- **In disconnected tools.** Revit doesn't know what Rhino explored. Figma's branch history doesn't reach into 3D.
- **In static snapshots.** Version 3 and version 7 exist, but the reasoning between them does not.

AI makes this worse. Models are asked to reason about design without access to the evolution, the decisions, or the spatial structure behind them. They see exports, not memory.

---

## What OOO Seeks to Achieve

OOO is the **first memory operating system for geometric design**.

It treats the evolution of 2D and 3D spatial structure as a first-class, queryable, immutable memory — with human reasoning woven through it.

### The central promise

> Pull any version. Get exactly that model. Understand everything that happened to get there.

### What "memory operating system" means

An operating system does not run applications — it provides the foundation they run on. OOO does not design buildings. It provides:

- **Storage substrate** for geometric evolution
- **Lineage engine** for timelines, forks, and reconciliation
- **Intelligence layer** for understanding what changed in space
- **Cognition index** for intent, decisions, and provenance
- **Access API** for humans, tools, and AI agents

Design applications — OOO connectors, firm-built tools, vendor integrations — are clients. They produce and consume memory through the OOO protocol. **Esi** is the hosted platform on top of OOO (like GitHub for git), not a CAD plugin.

---

## The Three Levels

OOO is not built to be better storage. It is built to be a new category.

### Level 1 — Storage

Save files. Sync files. Backup files.

This is what Dropbox does. OOO satisfies this as a consequence of its architecture, not as its purpose.

### Level 2 — Version Control

Versions. Timelines. Reconciliation. Rollback. Conflict detection.

This is what PDM systems and Onshape approach. OOO goes further — geometry-native channel deltas, not file snapshots.

### Level 3 — Memory Infrastructure

Intent. Decisions. Provenance. Search across history. AI understanding. Organizational memory.

**This is what OOO does.** Nothing in the market combines geometric versioning with structured design cognition across tools.

---

## Design Primitives

Where traditional systems think in files and commits, OOO thinks in geometric memory:

| OOO Primitive | Role |
|---------------|------|
| **State → Configuration** | Materialized scene graph at a point in time |
| **Version → Marker** | Named label on a record ("SD approved") |
| **Branch → Timeline** | Parallel design exploration |
| **Merge → Reconciliation** | Spatial unification of diverged timelines |
| **Geometry diff** | Shape data mutation on a SpatialEntity |
| **Material diff** | Appearance mutation without shape change |
| **Spatial diff** | Transform mutation without shape change |
| **Decision** | Recorded design choice with rationale and evidence |
| **Comment** | Annotation bound to entities and records |
| **Review** | Approval gate on a marker or record |
| **Intent** | Declared design goal scoping entities or the project |

---

## Capabilities

### Exact reconstruction

When a user pulls a version and downloads, they receive exactly the design as it existed at that record. OOO replays the timeline to materialize a Configuration, then the adapter exports to the native format. This is not approximate. It is not "close enough." It is the committed state.

### Forking

A team explores two massing options. Each option is a timeline forked from a common ancestor. Both share history up to the fork. Neither overwrites the other. The best option is reconciled back when ready.

### Team collaboration

Multiple designers work on the same project. Each completed design transaction appends a record. OOO provides permissions, provenance, and concurrent submit handling. The client (Esi, a plugin) provides the editing experience.

### Geometric intelligence

OOO knows the difference between a wall that moved and a wall that was resized — without loading mesh data. Geometry descriptors on every SpatialEntity enable change classification, spatial search, and structured reports.

### Cognition and organizational memory

Intent, decisions, comments, and reviews attach to records and entities. Memory accretes over time — a decision made in a meeting three days after a change can still bind to the record that enacted it. Over years, a firm's OOO instance becomes searchable organizational memory.

### AI-ready context

OOO assembles structured context — records, descriptors, decisions, lineage — for agents to consume. OOO does not embed an LLM. It provides the memory substrate agents need to reason about design.

---

## What Exists Today (and What Doesn't)

Parts of OOO's vision exist in isolation:

| Capability | Closest existing | Gap |
|------------|------------------|-----|
| Exact version pull | Onshape, ACC, Speckle | Tool-locked or file-centric |
| Forking | Onshape, Figma | Not infrastructure; not geometric |
| Multi-tool connectivity | Speckle | Snapshots, no real reconciliation |
| Team collaboration | Many tools | File-level, not memory-level |
| Intent + decision memory | Nothing | OOO's primary whitespace |
| AI context assembly | Nothing | OOO's primary whitespace |

No existing system combines geometric versioning, cross-tool infrastructure, structured cognition, and AI-ready memory. That is OOO's opportunity.

---

## Ecosystem and Business Model

OOO is **horizontal spatial memory infrastructure** — not a CAD-only product. MVP 1 proves the engine in Rhino; the buyer map spans design, storage, AI, GPU platforms, and gaming.

| Segment | Role | Examples |
|---------|------|----------|
| **Hosted users** | Esi + connectors | GSD students, small studios |
| **Engine OEMs** | Embed or self-host OOO Core | NVIDIA, Microsoft, Dropbox, AEC firms |
| **Agent consumers** | `assemble_context`, `search` | OpenAI, Anthropic, firm AI |
| **Connector builders** | Host plugins on open protocol | OOO for Rhino, Omniverse, Unreal, … |

```
GSD / studios     →  Esi (hosted platform) + OOO for Rhino
Enterprises       →  Self-hosted OOO + custom connectors
Storage clouds    →  OOO embed on their blob layer (semantic memory on sync)
AI labs           →  Agent API over project memory (OOO is not the LLM)
Gaming / 3D       →  OOO for Unreal / Omniverse / custom editors
```

Esi proves the category for individuals and schools. **OOO Core is what every other buyer licenses.**

See [Customer Segments](customer-segments.md) for the full map.

---

## Success Criteria

OOO succeeds when:

1. **Pull any record → exact model.** Reconstruction is byte-faithful through the adapter.
2. **Fork and reconcile** design options without file duplication or data loss.
3. **A team of five** can collaborate on one project across records without overwriting each other.
4. **"Why did we change X?"** is answerable from the cognition layer without asking a person.
5. **An AI agent** can query six months of design history and receive structured, accurate context.
6. **A second connector** (beyond Rhino) can attach without changing OOO core.
7. **Storage scales** — records stay small, geometry is not duplicated, history is preserved.

---

## Non-Goals

OOO will not:

- Replace CAD modeling tools
- Render or display geometry
- Solve parametric constraints
- Embed an LLM or AI model
- Dictate in-app UX for every host (connectors and OEMs own their panels; Esi owns platform UX only)
- Optimize for file backup as a primary use case
- Map Git concepts onto CAD files

---

## The Name

**OOO** — geometry memory.

> OOO is the memory infrastructure for geometric intelligence.  
> OOO is the operating system for organizational design memory.  
> OOO gives geometry memory.

Not file history. Not text diffs. The living evolution of spatial structure, with human reasoning woven through it.
