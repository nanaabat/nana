# MVP 0 Exit Checklist

Gate before **MVP 1 (Rhino)**. See [MVP Rollout](mvp-rollout.md) Step 0.

## Goal

Prove the memory loop without any CAD or UI:

```
submit_record → replay → get_configuration / pull_configuration → exact Configuration
```

## Accomplishments (0.1–0.5)

| # | Requirement | How to verify |
|---|-------------|---------------|
| 0.1 | Append-only record log; predecessors validated | `scenario_predecessor_rejected` |
| 0.2 | Geometry pool by content hash | `scenario_pool_hash_integrity` |
| 0.3 | Replay matches golden Configuration | `full_replay_matches_golden_config` |
| 0.4 | Pull at any record is exact | `scenario_replay_at_head_and_create` |
| 0.5 | 10 records; land on record 3 exact | `scenario_ten_records_land_on_third` |

## Pass criteria

| Criterion | Target | Test |
|-----------|--------|------|
| Golden fixtures | Pass | `cargo test --workspace` |
| submit_record (local) | < 50ms | `scenario_submit_performance` (release) |
| Replay 100 records | < 2s | `scenario_replay_100_records_performance` (release) |
| No CAD in core | — | `ooo-store` / `ooo-replay` have no Rhino deps |

## One command

```powershell
.\scripts\mvp0-test-suite.ps1
```

Green output = **MVP 0 complete**. Start MVP 1A only after this passes on your machine.

## Manual spot checks

```powershell
# Daemon
cargo run -p ooo-cli -- serve --port 8080

# API loop
.\scripts\demo-phase0-api.ps1

# CLI at intermediate record
cargo run -p ooo-cli -- config get --project-dir <dir> --at rec_01JYWALLCREATE01
cargo run -p ooo-cli -- config diff --project-dir <dir> --from rec_01JYWALLCREATE01 --to head
```

## Not required for MVP 0 exit

- gRPC (M0.8) — REST + CLI sufficient for MVP 1A
- Visual timeline / video replay UI — MVP 1+ / Esi
- Rhino plugin

## After exit

Proceed to [MVP 1A Live Test Prep](mvp1a-live-test-prep.md) and [MVP 1 Sub-Stages](mvp1-sub-stages.md) **1A — See** (history list, capture spatial, Land off).
