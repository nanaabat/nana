# Esi — Platform

**Esi is not a plugin.** It is the **hosted platform** for OOO — like GitHub is for git.

| Layer | Role |
|-------|------|
| **OOO Core** | Memory engine — what we sell |
| **Esi** | Platform — accounts, projects, org memory, team collaboration |
| **OOO Connectors** | Plugins in Rhino, Illustrator, InDesign, … |

**Story:** [GSD Story](../gsd-story.md) · **Product model:** [Platform Model](../platform-model.md)

---

## Product Position

```
OOO is the product firms and vendors buy.
Esi is how individuals and schools use OOO without self-hosting.
Connectors are how memory appears inside each design app.
```

| Audience | What they use |
|----------|---------------|
| **GSD student** | Esi account + OOO for Rhino (connector) |
| **Studio team** | Esi org + connectors across tools |
| **Enterprise AEC firm** | Self-hosted OOO — custom or slim connectors; Esi optional |
| **Software vendor** | Licensed OOO Core embedded in their product |

Esi proves demand and sets the bar. OOO is the infrastructure that lasts.

---

## What Esi provides (platform)

| Capability | Analog (GitHub) |
|------------|-----------------|
| User accounts & sign-in | github.com login |
| Organizations & teams | GitHub orgs |
| Project hosting | Remote repos |
| Permissions & sharing | Collaborators, teams |
| Web project view (later) | Repo browser, history on web |
| Sync endpoint for connectors | `git push` / `git pull` target |

Esi does **not** capture geometry from Rhino. Connectors do that. Esi hosts and coordinates project memory backed by OOO Core.

---

## Architecture

```
┌─────────────────────────────────────────┐
│  Rhino / Illustrator / InDesign         │
│  ┌───────────────────────────────────┐  │
│  │  OOO Connector (plugin)            │  │
│  │  • History panel, Land, Ask        │  │
│  │  • Host adapter                    │  │
│  └──────────────┬────────────────────┘  │
└─────────────────┼────────────────────────┘
                  │ OOO Protocol
       ┌──────────┼──────────┐
       │          │          │
       ▼          ▼          ▼
  Local OOO   Esi cloud   Enterprise
  (MVP 1)     OOO Core    OOO Core
```

**MVP 1:** Connectors talk to **local OOO Core** first. Esi account optional.  
**Step 4+:** Connectors sync to **Esi-hosted** projects for team memory.

---

## Esi vs OOO for Rhino (do not conflate)

| | Esi | OOO for Rhino |
|---|-----|---------------|
| **What** | Platform (web/cloud) | Rhino plugin (connector) |
| **Install** | Sign up at esi.* (future) | Package Manager / direct install |
| **Runs in** | Browser + cloud | Inside Rhino |
| **Does** | Host projects, orgs, sync | Capture, restore, History panel |

Wrong: *"Install Esi for Rhino."*  
Right: *"Install OOO for Rhino. Connect to your Esi project."* (or local-only for alpha)

---

## GSD default experience

For the first test cohort, the happy path is:

1. Create project on **Esi** (or local-only for 1A–1E alpha)
2. Install **OOO for Rhino** connector
3. Model in Rhino — memory flows through connector → OOO
4. Later: **OOO for Illustrator**, **OOO for InDesign** — same Esi project

**Recruiting line (Rhino wave):**

> *"Install OOO for Rhino. Travel your model's history. Land anywhere — exactly."*

**Full cohort line:**

> *"Your Rhino model, Illustrator diagrams, and InDesign boards — one Esi project memory."*

---

## Connector roadmap (first-party)

Esi platform works with any protocol-compliant connector. We ship first-party connectors for GSD:

| Build order | Host | Connector name | Cohort |
|-------------|------|----------------|--------|
| 1 | Rhino | **OOO for Rhino** | First test |
| 2 | Grasshopper | **OOO for Grasshopper** | First test |
| 3 | Illustrator | **OOO for Illustrator** | First test |
| 4 | InDesign | **OOO for InDesign** | First test |
| 5+ | Revit, AutoCAD, … | Per host | Later |

Rhino MVP 1 must pass **1F** before other connectors start.

Technical adapter specs: [Rhino](rhino.md) · [Illustrator](illustrator.md) · [InDesign](indesign.md)

---

## Enterprise without Esi

Firms that buy **OOO** directly:

- Deploy OOO Core on their infrastructure
- Build private connectors or embed protocol in existing tools
- Brand UX for their teams — no Esi UI required
- May still use `ooo-sdk` and the same schemas

Esi and enterprise OOO can coexist (e.g. firm OOO for production, Esi for external collaborators) — sync model TBD in ADR-005.

---

## Error UX (platform-facing)

When connectors surface Esi-backed state:

| Event | User sees (via connector) |
|-------|---------------------------|
| Sync complete | "Project synced" |
| Blob pending | "Syncing geometry…" |
| Concurrent edit | "Your partner changed this — review options" |
| Offline queue | "Changes saved locally — will sync to Esi" |

---

## Related

- [Platform Model](../platform-model.md)
- [Rhino Connector](rhino.md)
- [GSD Story](../gsd-story.md)
- [MVP Rollout](../mvp-rollout.md)
