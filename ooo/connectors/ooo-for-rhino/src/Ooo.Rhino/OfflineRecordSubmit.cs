using System;
using System.Net.Http;
using System.Text.Json;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Submit to Core when healthy; otherwise append to <see cref="CaptureJournal"/> and keep modeling.
/// </summary>
internal static class OfflineRecordSubmit
{
    internal sealed class Result
    {
        public bool Queued { get; init; }
        public string RecordId { get; init; } = "";
        public string TimelineHead { get; init; } = "";
        public SubmitRecordResponse? Response { get; init; }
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
            // Keep ordering: if journal already has pending, continue journaling so flush stays linear.
            CaptureJournal.Enqueue(projectId, recordId, timelineId, predecessor, payload, label, "core unreachable");
            session.TimelineHead = recordId;
            RhinoApp.WriteLine($"OOO: Queued locally — {CaptureJournal.StatusLine(projectId)}");
            return new Result { Queued = true, RecordId = recordId, TimelineHead = recordId };
        }

        try
        {
            var resp = client.SubmitRecordAsync(projectId, payload).GetAwaiter().GetResult();
            if (resp.Concurrent
                && !string.IsNullOrWhiteSpace(resp.AutoForkTimeline))
            {
                session.TimelineId = resp.AutoForkTimeline!;
                RhinoApp.WriteLine(
                    $"OOO: concurrent tip — kept your edit on fork {resp.AutoForkTimeline} "
                    + "(reconcile when ready).");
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
            RhinoApp.WriteLine(
                $"OOO: Queued locally — {ex.Message}. {CaptureJournal.StatusLine(projectId)}");
            return new Result { Queued = true, RecordId = recordId, TimelineHead = recordId };
        }
        catch (Exception ex) when (IsTransportFailure(ex))
        {
            CaptureJournal.Enqueue(projectId, recordId, timelineId, predecessor, payload, label, ex.Message);
            session.TimelineHead = recordId;
            RhinoApp.WriteLine(
                $"OOO: Queued locally — {ex.Message}. {CaptureJournal.StatusLine(projectId)}");
            return new Result { Queued = true, RecordId = recordId, TimelineHead = recordId };
        }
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
