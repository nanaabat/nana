using System;
using System.Collections.Generic;
using System.Text.Json;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Journal-first submit so EndCommand never waits on Core RTT (modeling zero-lag hard rule).
/// Flush + tip-race rebase run on <see cref="CaptureJournalFlushService"/>.
/// Solo Echo stays on the write timeline until Explore / Knife / branch.
/// </summary>
internal static class OfflineRecordSubmit
{
    internal sealed class Result
    {
        public bool Queued { get; init; }
        public string RecordId { get; init; } = "";
        public string TimelineHead { get; init; } = "";
        public SubmitRecordResponse? Response { get; set; }
    }

    public static Result TrySubmit(
        OooHttpClient client,
        DocumentSession session,
        string projectId,
        string recordId,
        JsonElement payload,
        string? label = null)
    {
        // Hard rule: never GetAwaiter().GetResult() SubmitRecord on the modeling path.
        _ = client;
        ReturnSoloToWriteTimeline(session, "capture");
        var timelineId = session.TimelineId ?? "tl_main";
        // Prefer remapped Core ids so flush does not submit stale local predecessors (ADR-006).
        var predecessor = session.TimelineHead;
        if (!string.IsNullOrWhiteSpace(predecessor))
        {
            var resolved = IdRemapStore.ResolveRecord(projectId, predecessor!);
            if (!string.Equals(resolved, predecessor, StringComparison.Ordinal))
            {
                predecessor = resolved;
                session.TimelineHead = resolved;
            }
        }
        var reason = CoreWatchService.IsCoreDown
            ? "core unreachable"
            : "modeling_zero_lag";
        CaptureJournal.Enqueue(projectId, recordId, timelineId, predecessor, payload, label, reason);
        session.TimelineHead = recordId;
        // Tag this moment to the active sheet (local index; no Core RTT).
        var sheetId = session.EchoSheetId;
        if (string.IsNullOrWhiteSpace(sheetId))
            sheetId = EchoSheetScope.ResolveSheetId(doc: null, session);
        SheetMomentStore.Remember(projectId, recordId, sheetId);
        // The durable record is already in the local journal. Reflect it in an open History
        // panel immediately; the deferred Core reload remains the eventual reconciliation.
        HistoryPanelHost.NotifyMomentCaptured(
            projectId,
            recordId,
            label,
            session.Actor,
            DateTime.UtcNow.ToString("o"));
        EmitEnqueued(projectId, recordId, CoreWatchService.IsCoreDown ? "core_down_or_backlog" : "modeling_zero_lag");
        OooLog.Debug($"OOO: Queued locally - {OfflineQueueStatus.StatusLine(projectId)}");
        // Debounced flush - never start Core HTTP on every Extrude/Move EndCommand.
        CaptureJournalFlushService.RequestFlushDebounced("end_command");
        return new Result { Queued = true, RecordId = recordId, TimelineHead = recordId };
    }

    /// <summary>
    /// Only Mist live may adopt Core ADR-006 <c>tl_concurrent_*</c> forks.
    /// Solo Seal / modeling / Land must stay on main (or an intentional Knife / Explore / Time Machine branch).
    /// </summary>
    internal static bool ShouldAcceptConcurrentFork(DocumentSession session) =>
        !string.IsNullOrEmpty(session.MistLiveSessionId);

    internal static bool IsAutoConcurrentTimeline(string? timelineId) =>
        !string.IsNullOrEmpty(timelineId)
        && timelineId!.StartsWith("tl_concurrent_", StringComparison.Ordinal);

    /// <summary>
    /// Solo hard lock: leave surprise ADR-006 forks. Intentional branches use Knife / Explore / Time Machine.
    /// </summary>
    internal static void ReturnSoloToWriteTimeline(DocumentSession session, string reason)
    {
        if (ShouldAcceptConcurrentFork(session)) return;
        if (!IsAutoConcurrentTimeline(session.TimelineId)) return;

        var from = session.TimelineId;
        session.TimelineId = TimelineFamily.RootTimelineId;
        RhinoApp.WriteLine(
            $"OOO: returned to main from auto fork {from?.Replace("tl_", "")} ({reason}). "
            + "Ordinary Seal / modeling never creates concurrent branches.");
        EsiPlatformClient.EmitFireAndForget("offline.concurrent_fork_solo_return", new Dictionary<string, object>
        {
            ["vault_id"] = session.ProjectId ?? "",
            ["from_timeline"] = from ?? "",
            ["reason"] = reason,
        });
    }

    private static void EmitEnqueued(string vaultId, string recordId, string reason)
    {
        EsiPlatformClient.EmitFireAndForget("offline.journal_enqueued", new Dictionary<string, object>
        {
            ["vault_id"] = vaultId,
            ["record_id"] = recordId,
            ["reason"] = reason,
            ["journal_depth"] = CaptureJournal.PendingCount(vaultId),
            ["outbox_depth"] = EsiChronicleOutbox.PendingCount(vaultId),
        });
    }
}
