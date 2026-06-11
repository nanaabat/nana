# Customer Segments

Who buys OOO, what they integrate, and how they relate to Esi and connectors.

**OOO is horizontal infrastructure** — memory for any evolving 2D/3D spatial structure. MVP 1 proves the engine in CAD (Rhino). The buyer map is much wider.

See also: [Platform Model](platform-model.md) · [Vision](vision.md) · [ADR-008](decisions/008-deployment-modes.md)

---

## One sentence

> **OOO is the memory operating system. Esi is our hosted platform. Everyone else licenses OOO and builds or uses connectors for their world.**

---

## Roles on the protocol

Every customer plays one or more of these roles. They are not product tiers — they are integration patterns.

| Role | What they do | Examples |
|------|--------------|----------|
| **Engine OEM** | Embed or self-host OOO Core | NVIDIA, Microsoft, Autodesk, Dropbox |
| **Connector builder** | Host plugin or pipeline that submits records | OOO for Rhino, OOO for Omniverse, firm internal tools |
| **Ingest pipeline** | Headless batch submit — no UI, no live host | IFC import, folder watcher, photogrammetry pipeline, PLM sync |
| **Viewer / auditor** | Read-only: lineage, compare, pull, export | Gov FOIA portal, client review, insurance forensics, legal |
| **Agent consumer** | Read memory via `search` / `assemble_context` | OpenAI, Anthropic, firm AI, Copilot-style assistants |
| **Hosted user** | Use Esi without running infrastructure | GSD students, small studios |

```
                    ┌─────────────────────────────┐
                    │         OOO Core            │
                    │  records · pool · replay ·  │
                    │  geometric intelligence       │
                    └──────────────┬──────────────┘
                                   │ OOO Protocol
     ┌─────────────┬───────────────┼───────────────┬─────────────┐
     ▼             ▼               ▼               ▼             ▼
 Connectors    Engine OEM      Agent API        Esi platform   Custom UX
 (Rhino,       (NVIDIA,        (OpenAI,         (hosted        (firm portal,
  Unreal,       Microsoft,     Anthropic)       projects)      Xbox tools)
  Illustrator)  Dropbox)
```

---

## Segment map

### Design & AEC (wedge — MVP 1)

| Buyer | Need | Deployment | Esi? | Connector |
|-------|------|------------|------|-----------|
| **GSD student** | Travel history, land exactly | Local OOO + Esi | Yes (default) | OOO for Rhino |
| **Architecture studio** | Cross-tool project memory | Esi or self-host | Often | Rhino, Illustrator, InDesign |
| **AEC enterprise** | Org memory, audit, custom UX | Self-hosted OOO | Optional | Firm-branded connectors |

**MVP 1 proves:** submit → replay → exact Configuration in Rhino.

---

### Storage & cloud platforms

| Buyer | Need | What they keep | What OOO adds |
|-------|------|----------------|---------------|
| **Dropbox** | Semantic layer on synced design files | Blob storage, sync, accounts | Record log, lineage, intelligence, replay |
| **OneDrive / Microsoft** | Design memory inside M365 | Azure blobs, identity | Same — may pair with Xbox or GitHub integrations |
| **Box, Google Drive** | Differentiated memory for creative files | Their storage stack | Protocol-compliant embed |

**Pitch:** *You keep sync and storage. OOO adds geometric memory — lineage, intelligence, and exact replay — that files alone cannot provide.*

They are **Engine OEMs**. They do not need Esi. They map OOO's geometry pool to their blob API via `BlobStore` (see [ADR-008](decisions/008-deployment-modes.md)).

---

### AI labs & agent platforms

| Buyer | Need | Relationship to OOO |
|-------|------|---------------------|
| **OpenAI** | Grounded context for design/architecture agents | **Agent consumer** — `assemble_context`, `search` |
| **Anthropic** | Structured spatial memory for Claude tools | Same |
| **Microsoft Copilot** | Memory for spatial workflows in M365 | Agent + possible Engine OEM (with OneDrive) |
| **Firm custom AI** | Query six months of project history accurately | Agent consumer on self-hosted OOO |

OOO is **not** an LLM. It is the **memory substrate** agents reason over:

```
Human models in Rhino
  → OOO for Rhino captures records
  → User or agent asks a question
  → Agent calls assemble_context (records, diffs, decisions, lineage)
  → LLM reasons over structured memory — not a PDF export
```

**Ship:** Agent API in Step 5 (`assemble_context`). Schemas and protocol already reserve the Agent actor.

---

### GPU & 3D platforms

| Buyer | Need | Connector direction |
|-------|------|---------------------|
| **NVIDIA** | Memory for Omniverse, digital twins, Isaac Sim | OOO for Omniverse / USD pipelines |
| **Autodesk** | Evolution memory across AEC tools | OOO for Revit, internal embed |
| **Unity / Epic** | Asset and world lineage | OOO for Unity / Unreal (post–MVP 1) |

They own rendering, simulation, and scene graphs. OOO owns **evolution memory** — fork a twin, land on Tuesday's layout, classify what moved.

---

### Gaming

| Buyer | Need | CAD parallel |
|-------|------|--------------|
| **Xbox / game studios** | Level forks, world history, playtest lineage | Fork massing options |
| **Microsoft (multi-surface)** | Xbox worlds + OneDrive assets + optional GitHub project memory | One buyer, several connectors |

| CAD | Gaming |
|-----|--------|
| Fork schematic options | Fork level layouts |
| Land on approved milestone | Land on playtest build N |
| "Why did we move the stair?" | "Why did we block this corridor?" |
| OOO for Rhino | OOO for Unreal / custom Xbox editors |

Same primitives: **SpatialEntity**, **Record**, **Timeline**, **Configuration**. Different hosts, different connectors — same OOO Core.

---

### Government & public sector

Government is a **strong fit** for OOO — often more than commercial studios — because public projects demand **audit, provenance, and long-lived memory** that file folders cannot provide.

| Buyer | Need | Deployment | Esi? |
|-------|------|------------|------|
| **Federal agencies** (GSA, USACE, VA, DoD installations) | Design history, approval trail, contractor handoffs | Self-hosted OOO (Mode B), often air-gapped | **No** |
| **State / municipal** (DOT, public works, planning) | Infrastructure lineage across decades | Agency cloud or on-prem | Rarely |
| **Defense & intelligence** | Facility / base / mission spatial memory | IL4/IL5 enclave, no public cloud | **No** |
| **Public–private partnerships** | Owner (gov) memory + contractor connectors | Gov-hosted OOO; contractors connect via protocol | Gov may expose sync endpoint only |

**Why government buys OOO (not Esi):**

| Government requirement | How OOO maps |
|------------------------|--------------|
| **Immutable audit trail** | Append-only record log — every design transaction preserved |
| **"Who changed what, when, why?"** | Cognition layer: decisions, reviews, markers on records |
| **Exact restore for disputes / FOIA** | Pull Configuration at any record → exact model at that moment |
| **Multi-contractor collaboration** | One project memory; provenance per actor; fork option studies |
| **Data sovereignty** | Self-hosted on `.gov` / `.mil` infra — no vendor cloud required |
| **Long project lifecycles** (30–50 yr) | Small records + content-addressed pool scale across decades |
| **AI oversight** | Agents read `assemble_context` — answers grounded in official memory, not chat |

**Pitch to government:**

> *OOO is the official memory of how a facility, bridge, or base evolved — who approved each change, and the exact spatial state at any point in that history.*

**Typical stack (no Esi):**

```
Contractors (Rhino, Revit, Civil 3D)
    → OOO connectors → Agency OOO Core (on-prem / GovCloud)
    → Agency portal (custom UX) + records for audit / FOIA
```

**Connectors that matter for gov** (after MVP 1): Revit, AutoCAD, Civil 3D, Rhino, plus GIS where infrastructure meets geography.

**Not MVP 1.** Government deals require self-hosted OOO, compliance packaging, and connectors beyond Rhino. GSD proves the engine; a federal pilot comes after **1F + Revit path + Mode B hardening**.

**Compliance (define before gov sales, not before MVP 1):**

| Requirement | When |
|-------------|------|
| FedRAMP / StateRAMP (if agency uses cloud OOO) | Pre–RFP |
| NIST 800-53 control mapping | Pre–RFP |
| CMMC (defense contractors accessing gov OOO) | Defense segment |
| Air-gapped install docs | Mode B packaging |
| FOIA / records-export API | Product feature on record log |

Esi's hosted cloud is a **poor default** for federal and defense — they buy **OOO Core** and run it themselves, like enterprise AEC but with stricter deployment rules.

---

## What we sell to whom

| Product | Primary buyers |
|---------|----------------|
| **OOO Core license** | Government agencies, AEC firms, NVIDIA, Microsoft, Dropbox, CAD vendors |
| **Esi subscription** | Individuals, schools, teams who won't self-host |
| **First-party connectors** | Bundled with Esi; reference for OEMs (OOO for Rhino, …) |
| **Agent API access** | OpenAI, Anthropic, enterprise AI teams (on top of OOO Core) |
| **ooo-sdk** | Anyone building connectors or embed integrations |

---

## Connector naming rule

First-party and third-party connectors follow one pattern:

```
OOO for {Host}
```

| Host | Connector | MVP priority |
|------|-----------|--------------|
| Rhino | OOO for Rhino | **MVP 1** |
| Grasshopper | OOO for Grasshopper | After 1F |
| Illustrator | OOO for Illustrator | Cohort wave |
| InDesign | OOO for InDesign | Cohort wave |
| Omniverse | OOO for Omniverse | Post–MVP 1 |
| Unreal | OOO for Unreal | Gaming pilot |
| Revit | OOO for Revit | AEC expansion |

OEMs may ship white-label connectors. The protocol is the contract; the name is branding.

---

## OOO vs host responsibilities

Applies to every segment — Esi, government, NVIDIA, OpenAI, Xbox:

| OOO always owns | Host platform always owns |
|-----------------|---------------------------|
| Record semantics, replay, exact Configuration | User accounts, billing |
| NodeId, timeline, fork/reconcile rules | Branding and primary UX |
| Geometric intelligence (descriptors, change class) | Auth (OAuth, SSO) — OOO accepts tokens, does not issue them |
| Protocol, schemas, canonical buffers | Native file formats in their sync folder |
| `assemble_context` structure for agents | Which LLM or renderer they plug in |

---

## Other segments (easy to miss)

These buyers are **not in the first pitch deck** but fit the same engine. None require MVP 1 restructure — they need **connectors or ingest paths** after the core is proven.

### Adjacent design & engineering

| Segment | Need | Connector / path |
|---------|------|------------------|
| **Manufacturing / product** | Part revision lineage | OOO for SolidWorks, Fusion, Onshape-as-host |
| **Interior / exhibition / set design** | Fast iteration memory | Rhino, SketchUp, Vectorworks |
| **Landscape & urban** | Site evolution + GIS context | Rhino, Civil 3D, **Esri** (GIS is spatial memory too) |
| **VFX / virtual production** | Shot/scene forks | USD ingest, Maya, Houdini |
| **Medical / dental CAD** | Surgical plan history | Specialized hosts — same primitives |
| **Fashion / soft goods** | Garment iteration | Clo3D, Marvelous Designer |

### Operations & lifecycle (owners, not authors)

| Segment | Need | Role |
|---------|------|------|
| **Facilities / building operators** | As-built memory after handover | Viewer + pull; records from construction |
| **Digital twin operators** | Twin state vs physical drift | Agent + viewer on embedded OOO |
| **Insurance / legal / forensics** | Prove spatial state at date X | Viewer + audit export |
| **Real estate / portfolio** | Building memory across acquisitions | Read-heavy; ingest from BIM handover |

### Channels & intermediaries (they don't model — they sell OOO)

| Segment | Need | Relationship |
|---------|------|--------------|
| **BIM consultants / managers** | Deploy OOO for client firms | Integrator + connector config |
| **System integrators** | Gov / enterprise digital twin programs | Mode B deploy + custom portal |
| **University IT / other schools** | Site license, not just GSD | Esi edu or self-host |
| **buildingSMART / standards bodies** | Interop specs (IFC), not memory | Partner on ingest, not competitor |
| **Construction PM** (Procore, etc.) | Link schedule/decisions to spatial records | Agent or webhook consumer of cognition API |

### Headless & machine consumers

| Segment | Need | Why it matters for architecture |
|---------|------|--------------------------------|
| **Import pipelines** | IFC/OBJ/USD → records without a designer UI | Dropbox "smart folder," gov bulk ingest |
| **Reality capture** | Scan → mesh → record | Construction verification |
| **Simulation / robotics** | Layout memory for Isaac, digital twin | NVIDIA path |
| **Generative 3D tools** | Version what the model produced | Agent provenance on generated geometry |

### Civic & public (beyond federal agencies)

| Segment | Need | Notes |
|---------|------|-------|
| **Public transparency** | Citizens see how a project evolved | Read-only portal on gov OOO |
| **Heritage / archaeology** | Reconstruction lineage | Long-horizon archive |
| **Humanitarian / disaster** | Rapid spatial memory in field tools | Offline Mode A |

---

## MVP restructure check

**Verdict: do not restructure MVP 1.** Step 0 → Rhino 1A–1F remains the correct wedge. Wider segments share the same core; they differ by **connector, ingest, or read API** — built **after** exact replay works.

| Question | Answer |
|----------|--------|
| Should MVP 1 target gaming or gov first? | **No** — Rhino / GSD first |
| Should Step 0 wait for Esi cloud? | **No** — local OOO only |
| Should we build Omniverse before Rhino 1F? | **No** |
| Do overlooked segments change primitives? | **No** — same Record, NodeId, SpatialEntity |
| Any Step 0 hardening from wider map? | **Yes — small, not a restructure** |

### Step 0 guardrails (additions only — same milestone)

| Guardrail | Why | Blocks |
|-----------|-----|--------|
| **Headless API** — CLI + gRPC, no UI assumption | Ingest pipelines, OEM embed, agents | Nothing extra in MVP 1 scope |
| **`BlobStore` trait** | Dropbox, gov, enterprise storage | Already in ADR-008 |
| **Actor types in records** (`human`, `agent`, `import`, `system`) | AI labs, batch ingest, audit | Schema field only |
| **Esi optional in 1A–1E** | Enterprise/gov never use Esi | No MVP change — confirm in docs |
| **Read API early** (`list_records`, `pull_configuration`) | Viewers, forensics, agents | Part of Step 0 anyway |
| **Cognition fields in schema** (empty until Step 3 UI) | Gov, legal, PM integrations later | No Step 1 UI work |

### What would force a restructure (none apply now)

| If this were true… | You'd restructure to… |
|--------------------|------------------------|
| Rhino can't achieve exact land | Fix core first — already Step 0 gate |
| Primary buyer is only Esi B2C | Deprioritize OEM — opposite of your strategy |
| Memory must be cloud-first | Flip local-first — wrong for CAD + gov |
| One connector must serve all hosts | Universal adapter — infeasible; keep per-host |

### Parallel tracks after 1F (not MVP 1)

```
Track A — Interactive connectors     Rhino → GH → ID → Revit → Unreal …
Track B — Headless ingest            IFC, folder watch, USD batch
Track C — Read-only / audit          Gov portal, client viewer, FOIA export
Track D — Agent API                  assemble_context (Step 5)
```

MVP 1 completes **Track A, first host only.** Other tracks reuse Step 0 output.

---

## MVP 1 vs platform ambition

| MVP 1 (now) | Platform (later) |
|-------------|------------------|
| Prove engine in Rhino | Omniverse, Unreal, gaming connectors |
| Local OOO daemon | Embedded library in OEM stacks |
| Human capture via connector | Agent `assemble_context` (Step 5) |
| GSD + Esi as default GTM | Enterprise, government, and OEM direct sales |

**Rhino is the reference connector, not the market ceiling.**

If Step 0 and MVP 1F pass, the same engine deck works for Anthropic (agent memory), NVIDIA (Omniverse embed), Microsoft (OneDrive + Xbox), or Dropbox (semantic sync) — different connector slide, same OOO Core.

---

## Positioning

**External:**

> OOO is the memory operating system for evolving spatial structure — in buildings, worlds, digital twins, and design files. Geometry memory for every tool that shapes space.

**Internal:**

> Prove it in CAD first. Build the engine domain-agnostic. Esi is one GTM path, not the only product.

---

## Related

- [Platform Model](platform-model.md)
- [ADR-008: Deployment Modes](decisions/008-deployment-modes.md)
- [ADR-009: Open vs Licensed Boundary](decisions/009-open-vs-licensed-boundary.md)
- [Protocol](protocol.md)
- [MVP Rollout](mvp-rollout.md)
