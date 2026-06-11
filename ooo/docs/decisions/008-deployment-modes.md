# ADR-008: Deployment Modes

**Status:** Accepted  
**Date:** 2026-06-10

## Context

OOO sells to many buyer types — GSD students (local), AEC firms (self-hosted), storage OEMs (Dropbox, OneDrive), GPU platforms (NVIDIA), gaming (Xbox), and AI labs (OpenAI, Anthropic). Step 0 must not paint us into a Rhino-only or Esi-only corner.

## Decision

OOO Core ships in **three deployment modes**. MVP 1 implements **Mode A only**. The core is built as a **library** with a thin **daemon wrapper** so Mode C does not require a rewrite.

### Mode A — Local daemon (MVP 1)

```
Host → Connector → localhost:ooo-daemon → files on disk
```

- Default for GSD alpha and MVP 1A–1F
- Offline-capable; no cloud required
- Esi account optional

### Mode B — Self-hosted service

```
Connectors → firm's OOO Core (VPC / on-prem) → firm blob + record storage
```

- Enterprise AEC, large studios, government
- Customer owns infra, auth, and branding
- Esi not required

### Mode C — Embedded library

```
Customer stack → OOO Core (crate / SDK) → customer's blob API + DB
```

- Storage OEMs (Dropbox, OneDrive), GPU platforms (NVIDIA), gaming (Xbox)
- OOO runs inside their process or sidecar; no `ooo-daemon` branding required
- Customer implements `BlobStore` against S3, Azure Blob, or internal pool

## Storage abstraction

All modes use the same internal interfaces:

| Interface | MVP 1 backend | OEM backend |
|-----------|---------------|-------------|
| **RecordStore** | SQLite or JSONL | Customer Postgres / equivalent |
| **BlobStore** | Local filesystem `pool/sha256/...` | S3, Azure Blob, customer pool |
| **IdentityRegistry** | SQLite | Same DB as records |
| **MemoryIndex** | Local (optional in MVP 1) | Customer search infra |

Records **never** embed geometry bytes — only `GeometryRef` hashes. OEMs keep blob storage; OOO keeps record semantics and replay.

## On-disk project layout (Mode A reference)

```
my-project.ooo/
├── project.json          # project_id, name, protocol version
├── records/              # append-only log (JSONL or SQLite)
├── pool/                 # content-addressed blobs (or external BlobStore)
├── registry/             # native_ref → NodeId
└── checkpoints/          # optional replay cache
```

OEMs map `pool/` to their blob API. Record log schema stays identical.

## Consequences

**Positive:**
- One codebase serves GSD, enterprise, and OEM deals
- MVP 1 stays simple (local daemon)
- Dropbox/NVIDIA integration is a backend swap, not a fork

**Negative:**
- Step 0 must define traits before picking storage tech
- Embedded mode needs packaging story (Rust crate / Go module) — post–MVP 1

## Alternatives considered

- **Rhino plugin bundles OOO inline** — rejected; engine must outlive host and serve many connectors
- **Cloud-only from day one** — rejected; local-first required for CAD offline workflow and OEM embed flexibility

## Related

- [Customer Segments](../customer-segments.md)
- [Storage](../storage.md)
- [Platform Model](../platform-model.md)
