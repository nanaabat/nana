# OOO

**Canonical home:** [`nana/ooo/`](.) in [github.com/nanaabat/nana](https://github.com/nanaabat/nana) — commit all OOO work here so you can `git pull` on any machine.

**Esi** (`new/esi/`) is the platform that will implement geometric memory using this spec — protocol, schemas, and ADRs in this folder are the contract Esi and connectors build against.

**OOO is the memory operating system for geometric design.**

It transforms 2D and 3D design data into a living memory layer — enabling versioning, forking, reconciliation, retrieval, and AI reasoning across the complete history of a project. Drawings and models are not static files. They are spatial structures that evolve. OOO preserves that evolution, together with the decisions and intent behind every change.

> OOO gives geometry memory.

---

## What OOO Is

OOO is infrastructure — **the product we sell**. It runs beneath OOO connectors, the Esi platform, firm-built tools, and AI agents, and provides the protocol, storage, and intelligence layer those clients depend on.

| Layer | Analogy | What OOO provides |
|-------|---------|-------------------|
| **Level 1 — Storage** | Dropbox | Save, sync, backup *(a consequence, not the goal)* |
| **Level 2 — Version control** | Traditional PDM | Versions, timelines, reconciliation, rollback |
| **Level 3 — Memory** | *Nothing exists yet* | Intent, decisions, provenance, search, AI context |

OOO is built for Level 3. Levels 1 and 2 emerge as properties of the architecture.

---

## What OOO Is Not

- **Not file history.** OOO does not version `.rvt`, `.dwg`, or `.3dm` files. It versions geometric structure.
- **Not text diffs.** Changes are geometry, material, spatial, and relational — not line conflicts.
- **Not Git for CAD.** OOO is designed from geometry, computer graphics, and memory theory — not by mapping source-control concepts onto binary files.
- **Not a CAD application.** OOO does not model, render, or solve constraints. Clients do that.

---

## Core Capabilities

- **Exact reconstruction** — Pull any point in a project's history and materialize the exact design configuration at that moment.
- **Forking** — Explore parallel design options as independent timelines without copying files.
- **Reconciliation** — Unify diverged timelines with channel-aware conflict detection.
- **Collaboration** — Multiple actors append to shared project memory with permissions and provenance.
- **Geometric intelligence** — Understand what changed (moved, resized, retyped) without loading full geometry.
- **Cognition layer** — Attach intent, decisions, comments, and reviews to the evolution of design.
- **AI-ready context** — Assemble structured memory for agents to reason over design history.

---

## Documentation

| Document | Description |
|----------|-------------|
| [Vision](docs/vision.md) | What OOO seeks to achieve and why it must exist |
| [Platform Model](docs/platform-model.md) | OOO (product), Esi (platform), connectors (plugins) |
| [Customer Segments](docs/customer-segments.md) | Buyers: CAD, storage OEMs, AI labs, NVIDIA, gaming, enterprise |
| [Primitives](docs/primitives.md) | The atomic units of geometric memory |
| [Architecture](docs/architecture.md) | System layers, stores, and data flow |
| [Storage](docs/storage.md) | How records stay fast and geometry stays lean |
| [Protocol](docs/protocol.md) | The contract between OOO and its clients |
| [Geometry Descriptor Spec](docs/geometry-descriptor-spec.md) | Canonical buffers, intelligence levels, change classification |
| [Glossary](docs/glossary.md) | Authoritative terminology |
| [Architecture Decisions](docs/decisions/README.md) | ADRs — decided and proposed |
| [MVP Rollout](docs/mvp-rollout.md) | Stance per MVP — OOO for Rhino first |
| [GSD Story](docs/gsd-story.md) | Application rollout: Rhino → GH → Revit → … |
| [Implementation Plan](docs/implementation-plan.md) | Phase 0 modules, milestones, build order |
| [ooo-mesh-v1 Spec](docs/binary/ooo-mesh-v1.md) | Canonical mesh binary format |
| [Rhino Adapter](docs/adapters/rhino.md) | First application (GSD) |
| [Esi](docs/adapters/esi.md) | Hosted platform (like GitHub for OOO) |
| [Schemas](schemas/README.md) | JSON Schema definitions |
| [Protobuf / gRPC](proto/README.md) | Proto definitions and service |
| [Examples](examples/) | Sample record and protocol payloads |

---

## Position in the Ecosystem

```
┌─────────────────────────────────────────────┐
│  Connectors: OOO for Rhino → GH → ID → …   │
├─────────────────────────────────────────────┤
│  Esi — platform (accounts, orgs, hosting)  │
├─────────────────────────────────────────────┤
│  OOO Core — memory engine (what we sell)    │
└─────────────────────────────────────────────┘
```

**First test cohort:** GSD students on **Rhino, Illustrator, and InDesign**.  
**Build order:** Rhino → Grasshopper → Illustrator → InDesign → Revit and others ([GSD Story](docs/gsd-story.md)).

**OOO** is the product — licensed by enterprises, storage clouds (Dropbox, OneDrive), AI labs (OpenAI, Anthropic), and 3D/gaming platforms (NVIDIA, Xbox). **Esi** is our hosted platform for schools and teams. **Connectors** (OOO for Rhino, Unreal, Omniverse, …) bring memory into each host. MVP 1 proves the engine in CAD first.

---

## Status

**Step 0 started** — Rust workspace under `crates/` ([ADR-010](docs/decisions/010-rust-implementation-language.md)).

```powershell
# 1. Rust: https://rustup.rs  (winget install Rustlang.Rustup)
# 2. Windows: Visual Studio Build Tools with "Desktop development with C++"
#    winget install Microsoft.VisualStudio.2022.BuildTools
cd ooo
cargo test
cargo run -p ooo-cli -- validate --file examples/record-minimal.json
```

Docs and schemas remain authoritative; implementation must match them.

---

## Git workflow

All OOO edits live in the **nana** monorepo: https://github.com/nanaabat/nana

### Editing in `Desktop\ooo` (Cursor can stay open)

A background watcher mirrors `Desktop\ooo` → `nana\ooo` on every save:

```powershell
# Start once per session (or it may already be running):
.\nana\scripts\watch-desktop-ooo.ps1
```

Then push to GitHub:

```powershell
.\nana\scripts\push-ooo.ps1 -Message "Describe your change"
```

Or in Cursor: **Terminal → Run Task → Push OOO to GitHub**

### Editing directly in `nana\ooo`

```bash
git clone https://github.com/nanaabat/nana.git
cd nana
# edit ooo/docs/ … ooo/schemas/ … ooo/proto/
git add ooo/
git commit -m "Describe your OOO change"
git push origin main
```

| Path in repo | What you edit |
|--------------|---------------|
| `ooo/docs/` | Vision, protocol, ADRs, MVP gates |
| `ooo/schemas/` | JSON Schema |
| `ooo/proto/` | gRPC / protobuf |
| `ooo/examples/` | Sample payloads |
| `new/esi/` | Esi platform (separate commits when touching product code) |

**Rule:** If it defines *what geometric memory is*, it goes in `ooo/`. If it is *how Esi presents or hosts* memory, it goes in `new/esi/`.
