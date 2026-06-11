# ADR-010: Rust for OOO Core

**Status:** Accepted  
**Date:** 2026-06-11

## Context

OOO Core must be a licensed memory operating system: local daemon, deterministic replay, content-addressed pool, gRPC/REST API, and future OEM embed (Dropbox, NVIDIA, government self-host). Connectors (Rhino) stay C#; Esi stays TypeScript.

Language options considered: Rust, Go, TypeScript, C#.

## Decision

**OOO Core is implemented in Rust** as a Cargo workspace under `ooo/crates/`.

| Crate | Responsibility |
|-------|----------------|
| `ooo-types` | Domain types matching JSON schemas |
| `ooo-store` | Record log, geometry pool, identity registry |
| `ooo-replay` | Configuration materialization |
| `ooo-cli` | Step 0 verification harness |
| `ooo-api` | HTTP/gRPC (Step 0 M0.6+) |

Connectors and Esi call OOO via **protocol only** (proto + schemas), not shared language runtime.

## Rationale

| Goal | Why Rust |
|------|----------|
| Memory OS / licensed engine | Single static binary, embeddable, no GC surprises on replay |
| Exact reconstruction | Strong typing + explicit error handling for deterministic paths |
| Long-horizon OEM sales | C ABI / library embed credible for NVIDIA, gov, storage clouds |
| Performance targets (50ms submit, 2s replay/100) | Native speed without hand-rolled C++ memory safety risk |
| Open protocol, closed core (ADR-009) | Rust ecosystem fits infrastructure products |

**Not chosen:**
- **Go** — excellent daemon story; weaker embed/licensing story for OEM C++ stacks
- **TypeScript** — Speckle-valid for servers; wrong long-term for licensed engine (ADR-009)
- **C#** — right for Rhino connector; couples core to one vendor ecosystem

## Consequences

**Positive:** One toolchain for store + replay + daemon; industry precedent (infra, databases, safety-critical systems).

**Negative:** Rust learning curve; team must install `rustup`. Rhino connector remains separate C# crate/repo.

## Related

- [Implementation Plan](../implementation-plan.md)
- [ADR-008: Deployment Modes](008-deployment-modes.md)
- [ADR-009: Open vs Licensed](009-open-vs-licensed-boundary.md)
