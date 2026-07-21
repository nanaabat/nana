# Offline sync program: wave status

See [offline-sync-acceptance.md](offline-sync-acceptance.md) for use-case IDs.

| Wave | Status | Notes |
|------|--------|-------|
| 0 Spec lock | Done | ADR-005/006 Accepted; acceptance matrix |
| 1 Esi chronicle outbox | Done | `EsiChronicleOutbox` + `EsiOutboxFlushService` |
| 2 Core-down journal | Done | `CaptureJournal` + flush; CoreWatch no longer pauses capture |
| 3 ADR-005 Core sync | Done | `/sync/push` `/sync/pull` + Rhino `CoreSyncService` |
| 4 ADR-006 concurrent | Done | Auto-fork in `ProjectStore::append`; Rhino/Revit handle response |
| 5 Mist Phase 1 closeout | Done | Promote/Save-As already present; S2 wired; matrix updated |
| 6 Live reconnect F1/F3 | Done | MistLiveSocket reconnect + `ResyncOpsFromSeqAsync` |
| 7 Desk offline queue | Done | `lib/desktop/offline-commit-queue.ts` + unit tests |
| 8 Hosts A3 | Done | Rhino A3; Revit journals via shared `Ooo.Client` |

## Follow-up hardening (2026-07-21)

| Fix | Status |
|-----|--------|
| Remap + pool upload before Land after journal flush | Done (`IdRemapStore`, pool put in flush, Land gate) |
| Outbox/journal UX: count, age, Retry, oldest error | Done (`OfflineQueueStatus`, History **Retry sync**) |
| Analytics: queue depth, flush failures, concurrent forks | Done (`offline.*` emit events) |
| History: explicit local-only head while queued | Done (`[local-only]` rows + status head label) |
