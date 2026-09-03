# Platform Model — OOO, Esi, and Connectors

How the products relate — and what each layer is **not**.

---

## One sentence

**OOO is the memory engine we sell. Esi is the website. Desk is the desktop app. Dood is the CAD adapter. Connectors in git still live under `ooo/connectors`.**

---

## The GitHub analogy

| Git / GitHub world | OOO world |
|--------------------|-----------|
| **Git** — version engine | **OOO** — memory engine |
| **GitHub** — hosted platform, accounts, orgs, collaboration | **Esi** — hosted platform on top of OOO |
| **git client** — CLI, IDE integration | **Dood** — CAD adapter (Rhino, Illustrator, …); git path `ooo/connectors` |
| **Self-hosted GitLab / enterprise Git** | **Self-hosted OOO** — firm runs their own engine |
| **Custom internal tools on git protocol** | **Custom firm UX** on OOO protocol |

Students and studios can use **Esi** (the platform) with default connectors.  
Enterprises can **buy OOO** and run their own stack — slimmer UX, their CAD tools, their policies.

**Esi is not the CAD adapter.** Dood is. First-party Dood for Rhino still ships from `ooo/connectors/ooo-for-rhino` (package `Ooo.Rhino.rhp`).

---

## What we sell

| Product | Role | Buyer |
|---------|------|-------|
| **OOO Core** | Memory OS — record log, geometry pool, replay, protocol | **Primary product.** Firms, vendors, storage OEMs, AI labs, GPU/gaming platforms |
| **Esi** | Platform — accounts, projects, org memory, default collaboration UX | Individuals, schools (GSD), teams who want hosted |
| **OOO Connectors** | Host plugins — capture, restore, memory panels in CAD/2D apps | Shipped with Esi; also buildable by anyone on the protocol |

OOO is infrastructure you **license and deploy**.  
Esi is how most people **experience** OOO without running their own servers — like GitHub for git.

---

## The stack (defined)

```
┌─────────────────────────────────────────────────────────────┐
│  HOST APPS                                                   │
│  Rhino │ Illustrator │ InDesign │ Revit │ (firm's own app)  │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  OOO Connector (plugin per host)                        │ │
│  │  • Memory UI (History, Land, Options, Ask — by MVP)    │ │
│  │  • Host adapter (capture + restore)                     │ │
│  └──────────────────────────┬─────────────────────────────┘ │
└─────────────────────────────┼───────────────────────────────┘
                              │
                       OOO Protocol
                 (REST / gRPC — schemas + proto)
                              │
         ┌────────────────────┼────────────────────┐
         │                    │                    │
         ▼                    ▼                    ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│  OOO Core       │  │  OOO Core       │  │  Esi Platform   │
│  (local)        │  │  (self-hosted)  │  │  (hosted)       │
│  MVP 1 default  │  │  enterprise     │  │  accounts, orgs │
└─────────────────┘  └─────────────────┘  └────────┬────────┘
                                                    │
                                            manages / syncs
                                                    ▼
                                            OOO Core (cloud)
```

| Layer | Name | Runs where | What user sees |
|-------|------|------------|----------------|
| **Host** | Rhino, Illustrator, … | User's machine | Main design window |
| **Connector** | OOO for Rhino, … | Inside host (plugin) | History panel, Land |
| **Engine** | **OOO Core** | Local process or firm server | Nothing — deterministic service |
| **Platform** | **Esi** | Web + cloud (optional) | Sign-in, projects, team, org memory |

---

## What OOO is NOT

| Analogy | OOO? | Why not |
|---------|------|---------|
| **AI model** (GPT weights) | ❌ | Deterministic storage + replay, not inference |
| **Esi** | ❌ | Esi is the platform; OOO is the engine underneath |
| **The Rhino plugin** | ❌ | Plugin is a **connector** — a client of OOO |
| **A file format** (.3dm) | ❌ | OOO stores evolution, not a single snapshot |

---

## What OOO IS

| Analogy | Fit |
|---------|-----|
| **Git engine** | Append-only history, replay, forks — for geometry |
| **Database server** | Stores + queries; connectors read/write via API |
| **OS service** | Background memory subsystem apps depend on |

**Marketing:** *"OOO gives geometry memory."*  
**Engineering:** *"OOO Core is a service implementing the OOO protocol. Connectors and Esi are clients."*

---

## How connectors plug in (not like AI)

```
OOO for Rhino --[submit_record]--> OOO Core --stores--> disk
OOO for Rhino <--[pull_configuration]-- OOO Core --replays--> exact state
```

| | AI model | OOO |
|---|----------|-----|
| **Loaded how** | Weights into RAM/GPU | Service (local, self-hosted, or via Esi) |
| **Output** | Probabilistic generation | Exact Configuration |
| **Shipped as** | Model file | Engine + protocol |

**AI (Step 5):** Agents call `assemble_context` on OOO. OOO feeds memory **to** an LLM; OOO is not the model.

---

## Deployment modes

### Mode 1 — Local OOO (MVP 1)

```
Rhino → OOO for Rhino → localhost OOO Core → files on disk
```

- One student, one machine, offline-capable studio
- Esi account optional (can add sync later)
- **Ship:** MVP 1A–1F

### Mode 2 — Esi platform (hosted)

```
Connectors → Esi (accounts, projects) → cloud OOO Core
```

- Default for GSD cohort and teams
- Like pushing to GitHub — memory lives in the platform
- **Ship:** Step 4 prep and beyond

### Mode 3 — Enterprise OOO (self-hosted)

```
Firm's connectors → firm's OOO Core → their infra
```

- Company buys OOO; runs engine on their network
- Builds or brands their own connector UX — streamlined for their teams or in-house software
- Esi not required; protocol is the contract
- **Ship:** After protocol + core are stable (post–MVP 1)

| Mode | Who | OOO location | Esi? |
|------|-----|--------------|------|
| Local | MVP 1 alpha | Beside project / `~/.ooo/` | Optional |
| Esi hosted | Students, studios | Esi cloud | Yes |
| Enterprise | Firms, vendors | Customer infra | No (or hybrid) |

---

## Enterprise: custom experience on OOO

Companies do not need Esi's default UI. They buy **OOO** and get:

- Self-hosted memory engine
- Protocol + schemas + SDK
- Geometric intelligence and cognition index
- Freedom to embed memory in **their** tools

Examples:

| Customer | Their experience |
|----------|------------------|
| **Large AEC firm** | OOO behind internal Revit/Rhino toolbar — firm-branded, no Esi panel |
| **Software vendor** | OOO as backend for their app's version/history feature |
| **Storage OEM** (Dropbox, OneDrive) | OOO embed on their blob layer — semantic memory on sync |
| **AI lab** (OpenAI, Anthropic) | Agent API — `assemble_context` over project memory |
| **GPU / gaming** (NVIDIA, Xbox) | OOO for Omniverse / Unreal — world and asset lineage |
| **GSD (default)** | Esi platform + OOO for Rhino / Illustrator / InDesign connectors |

Esi proves the category for hosted users. OOO is the durable product. See [Customer Segments](customer-segments.md).

---

## Contract between layers

| Doc | Defines |
|-----|---------|
| [protocol.md](protocol.md) | API between connectors and OOO Core |
| [schemas/](../schemas/) | JSON types |
| [proto/](../proto/) | gRPC mirror |
| [mist-model.md](mist-model.md) | Mist vault / document / branch / live / commit |
| [decisions/013-mist-collaboration.md](decisions/013-mist-collaboration.md) | Durable Mist before live |
| [decisions/014-mist-live-session.md](decisions/014-mist-live-session.md) | Live session (2 mutators + observe) |
| [mist-host-adapter.md](mist-host-adapter.md) | CAD-agnostic host adapter |

- **Connectors** implement protocol **client** + host adapter
- **OOO Core** implements protocol **server**
- **Esi** implements platform APIs (auth, orgs, project hosting) — wraps OOO Core for hosted tenants
- **Mist** is Echo’s collaboration layer (ACL + optional live), not a separate store

`ooo-sdk` (planned): thin client so firms and connectors don't reimplement HTTP.

---

## Multiple connectors, one project

One OOO **project** can receive records from many hosts:

```
rhino:{guid}        ──►  project "Studio Spring 2026"
illustrator:{id}    ──►  same project
indesign:{id}       ──►  same project
```

Different connectors, same project ID, same protocol — whether backed by local OOO, Esi, or enterprise OOO.

---

## What to define now vs later

### Define now ✅

| Decision | Choice |
|----------|--------|
| **OOO** = sellable memory engine | Yes |
| **Esi** = platform (GitHub-like), not plugin | Yes |
| **Connectors** = host plugins (OOO for Rhino, …) | Yes |
| Connection = **REST/gRPC** (schemas exist) | Yes |
| MVP 1 = **local OOO Core** + **OOO for Rhino** | Yes |
| Enterprises can run OOO without Esi | Yes |

### Define before Step 4

| Decision | When |
|----------|------|
| Esi platform APIs (auth, tenancy) | Step 4 |
| Sync between local and Esi-hosted OOO | ADR-005 |
| Vault bind on connect (not folder pair first) | ADR-012 |
| Selectable engine profiles (Jump/Merge behavior) | ADR-011 |
| OEM license tier names and pricing | Post–MVP 1 |

### Defined ✅ (pre–MVP 1)

| Decision | Doc |
|----------|-----|
| Customer segments (CAD, storage, AI, GPU, gaming) | [customer-segments.md](customer-segments.md) |
| Deployment modes A/B/C | [ADR-008](decisions/008-deployment-modes.md) |
| Open protocol vs licensed engine | [ADR-009](decisions/009-open-vs-licensed-boundary.md) |
| Protocol v1 MVP subset | [protocol.md](protocol.md) |
| On-disk project layout | [storage.md](storage.md), ADR-008 |

### Do not define yet

- Esi pricing vs OOO enterprise license tiers
- White-label connector branding guidelines
- Cloud vendor for Esi

---

## Glossary (platform)

| Term | Meaning |
|------|---------|
| **OOO Core** | The running memory engine — **the product** |
| **OOO Protocol** | API contract for connectors and platform |
| **Esi** | Hosted platform on OOO — accounts, orgs, default collaboration (like GitHub) |
| **Connector** | Host plugin — adapter + memory UI (e.g. OOO for Rhino) |
| **Adapter** | Host-specific capture/restore logic inside a connector |
| **Host** | Rhino, Illustrator, InDesign, firm custom app, … |
| **Project** | One memory scope (one studio assignment or firm job) |

---

## Related

- [Architecture](architecture.md)
- [Esi Platform](adapters/esi.md)
- [Rhino Connector](adapters/rhino.md)
- [MVP 1 Architecture](mvp1-architecture-and-discovery.md)
- [Protocol](protocol.md)
