using System;
using System.Collections.Generic;
using System.IO;
using System.Net.Http;
using System.Text.Json;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Submit to Core when healthy; otherwise append to <see cref="CaptureJournal"/> and keep modeling.
/// Solo Echo stays on the write timeline (usually main) until the user chooses Explore / Knife / branch.
/// ADR-006 auto-fork is only accepted for Mist live or an already-concurrent line.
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
        var timelineId = session.TimelineId ?? "tl_main";
        var predecessor = session.TimelineHead;

        if (CoreWatchService.IsCoreDown || CaptureJournal.PendingCount(projectId) > 0)
        {
            CaptureJournal.Enqueue(projectId, recordId, timelineId, predecessor, payload, label, "core unreachable");
            session.TimelineHead = recordId;
            EmitEnqueued(projectId, recordId, "core_down_or_backlog");
            OooLog.Debug($"OOO: Queued locally - {OfflineQueueStatus.StatusLine(projectId)}");
            return new Result { Queued = true, RecordId = recordId, TimelineHead = recordId };
        }

        try
        {
            var resp = client.SubmitRecordAsync(projectId, payload).GetAwaiter().GetResult();

            if (resp.Concurrent && !string.IsNullOrWhiteSpace(resp.AutoForkTimeline))
            {
                if (!ShouldAcceptConcurrentFork(session)
                    && TryRebaseOntoTip(client, session, projectId, payload, resp, out var rebased))
                {
                    resp = rebased!;
                }
                else if (!ShouldAcceptConcurrentFork(session))
                {
                    // Stay on main: queue a tip-appended retry instead of switching to tl_concurrent_*.
                    var tip = ResolveTip(client, projectId, session, resp);
                    var retryPayload = string.IsNullOrWhiteSpace(tip)
                        ? payload
                        : WithPredecessorAndTimeline(payload, tip!, timelineId);
                    CaptureJournal.Enqueue(
                        projectId, recordId, timelineId, tip ?? predecessor, retryPayload, label,
                        "solo tip race - keep main");
                    session.TimelineId = timelineId;
                    session.TimelineHead = recordId;
                    EmitEnqueued(projectId, recordId, "solo_tip_race");
                    OooLog.Debug(
                        "OOO: tip race - queued append on main (no concurrent branch). "
                        + OfflineQueueStatus.StatusLine(projectId));
                    CaptureJournalFlushService.RequestFlush("solo_tip_race");
                    return new Result { Queued = true, RecordId = recordId, TimelineHead = recordId };
                }
                else
                {
                    session.TimelineId = resp.AutoForkTimeline!;
                    OfflineGapGuards.NotifyConcurrentFork(
                        session, resp.AutoForkTimeline!, resp.ForkedFrom);
                }
            }

            return new Result
            {
                Queued = false,
                RecordId = resp.RecordId ?? recordId,
                TimelineHead = resp.TimelineHead ?? recordId,
                Response = resp,
            };
        }
        catch (HttpRequestException ex)
        {
            CaptureJournal.Enqueue(projectId, recordId, timelineId, predecessor, payload, label, ex.Message);
            session.TimelineHead = recordId;
            EmitEnqueued(projectId, recordId, "http");
            OooLog.Debug(
                $"OOO: Queued locally - {ex.Message}. {OfflineQueueStatus.StatusLine(projectId)}");
            return new Result { Queued = true, RecordId = recordId, TimelineHead = recordId };
        }
        catch (Exception ex) when (IsTransportFailure(ex))
        {
            CaptureJournal.Enqueue(projectId, recordId, timelineId, predecessor, payload, label, ex.Message);
            session.TimelineHead = recordId;
            EmitEnqueued(projectId, recordId, "transport");
            OooLog.Debug(
                $"OOO: Queued locally - {ex.Message}. {OfflineQueueStatus.StatusLine(projectId)}");
            return new Result { Queued = true, RecordId = recordId, TimelineHead = recordId };
        }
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

    /// <summary>
    /// Solo false-concurrent: client tip lagged our own last moment (History refresh race, Paste).
    /// Retry on the original timeline with predecessor = current tip.
    /// </summary>
    private static bool TryRebaseOntoTip(
        OooHttpClient client,
        DocumentSession session,
        string projectId,
        JsonElement payload,
        SubmitRecordResponse first,
        out SubmitRecordResponse? rebased)
    {
        rebased = null;
        var originalTimeline = first.OriginalTimeline
            ?? session.TimelineId
            ?? "tl_main";
        if (originalTimeline.StartsWith("tl_concurrent_", StringComparison.Ordinal))
            return false;

        var tip = ResolveTip(client, projectId, session, first);
        if (string.IsNullOrWhiteSpace(tip)) return false;

        var forkedFrom = first.ForkedFrom;
        if (!string.IsNullOrWhiteSpace(forkedFrom)
            && string.Equals(tip, forkedFrom, StringComparison.Ordinal))
        {
            tip = ResolveTip(client, projectId, session, first, forceHistory: true);
            if (string.IsNullOrWhiteSpace(tip)
                || string.Equals(tip, forkedFrom, StringComparison.Ordinal))
                return false;
        }

        try
        {
            var retryPayload = WithPredecessorAndTimeline(payload, tip!, originalTimeline);
            var second = client.SubmitRecordAsync(projectId, retryPayload).GetAwaiter().GetResult();
            if (second.Concurrent)
            {
                tip = ResolveTip(client, projectId, session, second, forceHistory: true);
                if (string.IsNullOrWhiteSpace(tip)) return false;
                retryPayload = WithPredecessorAndTimeline(payload, tip!, originalTimeline);
                second = client.SubmitRecordAsync(projectId, retryPayload).GetAwaiter().GetResult();
                if (second.Concurrent) return false;
            }

            session.TimelineId = originalTimeline;
            session.TimelineHead = second.TimelineHead ?? tip;
            OooLog.Debug(
                "OOO: tip had moved (own earlier moment). Appended on main instead of forking.");
            EsiPlatformClient.EmitFireAndForget("offline.concurrent_rebase_ok", new Dictionary<string, object>
            {
                ["vault_id"] = projectId,
                ["from_pred"] = first.ForkedFrom ?? "",
                ["onto_tip"] = tip!,
                ["record_id"] = second.RecordId ?? "",
            });
            rebased = second;
            return true;
        }
        catch
        {
            return false;
        }
    }

    private static string? ResolveTip(
        OooHttpClient client,
        string projectId,
        DocumentSession session,
        SubmitRecordResponse resp,
        bool forceHistory = false)
    {
        var originalTimeline = resp.OriginalTimeline
            ?? session.TimelineId
            ?? "tl_main";
        string? tip = forceHistory ? null : resp.OriginalTimelineHead;
        try
        {
            var hist = client.GetHistoryAsync(projectId, originalTimeline).GetAwaiter().GetResult();
            if (!string.IsNullOrWhiteSpace(hist.TimelineHead))
                tip = hist.TimelineHead;
        }
        catch
        {
            // keep OriginalTimelineHead
        }

        return tip;
    }

    private static JsonElement WithPredecessorAndTimeline(
        JsonElement record,
        string predecessor,
        string timelineId)
    {
        using var doc = JsonDocument.Parse(record.GetRawText());
        using var ms = new MemoryStream();
        using (var writer = new Utf8JsonWriter(ms))
        {
            writer.WriteStartObject();
            foreach (var prop in doc.RootElement.EnumerateObject())
            {
                if (prop.NameEquals("predecessors"))
                {
                    writer.WritePropertyName("predecessors");
                    writer.WriteStartArray();
                    writer.WriteStringValue(predecessor);
                    writer.WriteEndArray();
                }
                else if (prop.NameEquals("timeline_id"))
                {
                    writer.WriteString("timeline_id", timelineId);
                }
                else
                {
                    prop.WriteTo(writer);
                }
            }
            writer.WriteEndObject();
        }

        return JsonDocument.Parse(ms.ToArray()).RootElement.Clone();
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

    private static bool IsTransportFailure(Exception ex)
    {
        if (ex is HttpRequestException) return true;
        if (ex is TimeoutException) return true;
        var msg = ex.Message ?? "";
        return msg.IndexOf("connection", StringComparison.OrdinalIgnoreCase) >= 0
               || msg.IndexOf("refused", StringComparison.OrdinalIgnoreCase) >= 0
               || msg.IndexOf("unreachable", StringComparison.OrdinalIgnoreCase) >= 0
               || msg.IndexOf("timed out", StringComparison.OrdinalIgnoreCase) >= 0;
    }
}
