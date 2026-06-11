# ADR-009: Open vs Licensed Boundary

**Status:** Accepted  
**Date:** 2026-06-10

## Context

OOO sells to enterprises, storage OEMs, AI labs, and GPU platforms. Every serious buyer asks: *what is open for ecosystem adoption vs what is licensed IP?*

## Decision

**Open the protocol. License the engine and intelligence.**

### Open (ecosystem — adoption without permission)

| Asset | Purpose |
|-------|---------|
| JSON Schemas (`schemas/`) | Interoperable record and entity types |
| Protobuf / gRPC (`proto/`) | Wire contract for connectors and agents |
| Protocol documentation | Integration guide for any host |
| `ooo-mesh-v1` and future canonical buffer specs | Cross-tool geometry interchange |
| `ooo-sdk` (client library) | Thin protocol client for connectors |
| Example payloads | Conformance testing |

Anyone may build a connector, agent client, or OEM integration against the open protocol without licensing OOO Core — but **running production memory at scale** uses the licensed engine.

### Licensed (commercial IP — what we sell)

| Asset | Purpose |
|-------|---------|
| **OOO Core** | Record log, replay engine, geometry pool orchestration |
| **Geometric intelligence** | Descriptor computation, change classification (G0–G2) |
| **Cognition index** | Intent, decisions, search, embeddings over memory |
| **Context assembler** | `assemble_context` for AI agents |
| **Esi platform** | Hosted accounts, orgs, projects, sync (our SaaS) |

### Reference connectors

First-party connectors (OOO for Rhino, etc.) may be open-source for adoption or source-available under separate terms — **TBD at first public release**. The protocol does not depend on their license.

## Rationale

| Stakeholder | Benefit |
|-------------|---------|
| **NVIDIA / Xbox / Dropbox** | Embed licensed Core; build private connectors on open protocol |
| **OpenAI / Anthropic** | Integrate agent clients against documented APIs |
| **Community** | Build connectors without forking the engine |
| **OOO company** | Revenue from engine license, Esi, and enterprise support |

## Consequences

**Positive:**
- Clear pitch: "Git protocol is open; GitHub and enterprise git are products"
- OEMs can commit to integration before pricing is final

**Negative:**
- Must maintain schema/proto stability within v1 major
- Open SDK must not leak proprietary classification algorithms — intelligence stays in Core

## Not decided yet (post–MVP 1)

- Exact license names (BSL, commercial embed, tiered OEM)
- Whether `ooo-sdk` is MIT while Core is commercial
- Open-source reference connector policy

## Related

- [Customer Segments](../customer-segments.md)
- [ADR-008: Deployment Modes](008-deployment-modes.md)
- [Protocol](../protocol.md)
