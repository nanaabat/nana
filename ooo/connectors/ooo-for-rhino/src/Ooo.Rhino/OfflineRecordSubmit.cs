using System;
using System.Collections.Generic;
using System.Text.Json;
using Ooo.Client;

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
        var timelineId = session.TimelineId ?? "tl_main";
        var predecessor = session.TimelineHead;
        var reason = CoreWatchService.IsCoreDown
            ? "core unreachable"
            : "modeling_zero_lag";
        CaptureJournal.Enqueue(projectId, recordId, timelineId, predecessor, payload, label, reason);
        session.TimelineHead = recordId;
        EmitEnqueued(projectId, recordId, CoreWatchService.IsCoreDown ? "core_down_or_backlog" : "modeling_zero_lag");
        OooLog.Debug($"OOO: Queued locally - {OfflineQueueStatus.StatusLine(projectId)}");
        // Debounced flush - never start Core HTTP on every Extrude/Move EndCommand.
        CaptureJournalFlushService.RequestFlushDebounced("end_command");
        return new Result { Queued = true, RecordId = recordId, TimelineHead = recordId };
    }

    /// <summary>
    /// Solo Echo must stay on main (or the branch the user chose). Auto-fork only for Mist live
    /// or when already writing on a concurrent line.
    /// </summary>
    internal static bool ShouldAcceptConcurrentFork(DocumentSession session)
    {
        if (!string.IsNullOrEmpty(session.MistLiveSessionId))
            return true;
        var tl = session.TimelineId ?? "";
        return tl.StartsWith("tl_concurrent_", StringComparison.Ordinal);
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
