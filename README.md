# nana

Monorepo for **Esi** (hosted platform) and **OOO** (geometry memory engine — specs and protocol).

| Path | What |
|------|------|
| [`new/esi/`](new/esi/) | **Esi** — web, desktop, Supabase, Time Machine UX |
| [`ooo/`](ooo/README.md) | **OOO** — canonical design docs, JSON schemas, protobuf, ADRs, MVP rollout |
| [`packages/`](packages/) | Shared UI and utils |
| [`apps/`](apps/) | Other applications |
| [`hardware/`](hardware/) | Firmware and hardware |

**Product split:** OOO is the engine (what we license). Esi is the platform (what most users sign into). Connectors (OOO for Rhino, …) ship with Esi or as separate packages.

**Start reading OOO:** [ooo/docs/README.md](ooo/docs/README.md)  
**Start reading Esi:** [new/esi/docs/ooo/README.md](new/esi/docs/ooo/README.md) (Esi-facing OOO vocabulary; defers to `ooo/` for protocol and primitives)
