using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Background warm of Seal / tip ground truth so left-click Land feels snappy.
/// Never runs on EndCommand (modeling zero-lag). Idle only — and never blocks Idle with Core RTT.
/// </summary>
internal static class LandWarmService
{
    private static readonly HashSet<string> Scheduled = new(StringComparer.Ordinal);

    /// <summary>After Seal: ensure this tip has local recoverable geometry before the user Lands.</summary>
    public static void ScheduleAfterSeal(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string recordId)
    {
        ScheduleWarm(doc, session, client, recordId, "seal");
    }

    /// <summary>Warm every Seal tip while History is open (Idle). No tip-count cap.</summary>
    public static void ScheduleSealTips(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        IEnumerable<string> recordIds,
        int max = int.MaxValue)
    {
        if (doc is null || client is null || string.IsNullOrEmpty(session.ProjectId)) return;
        var n = 0;
        foreach (var id in recordIds)
        {
            if (string.IsNullOrWhiteSpace(id)) continue;
            ScheduleWarm(doc, session, client, id, "seals_list");
            if (++n >= max) break;
        }
    }

    private static void ScheduleWarm(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string recordId,
        string reason)
    {
        if (doc is null || string.IsNullOrWhiteSpace(recordId) || string.IsNullOrEmpty(session.ProjectId))
            return;

        var projectId = session.ProjectId!;
        var key = projectId + "|" + recordId;
        lock (Scheduled)
        {
            if (!Scheduled.Add(key)) return;
        }

        var serial = doc.RuntimeSerialNumber;

        void WarmWhenIdle(object? sender, EventArgs e)
        {
            var activeSession = DocumentSession.ForDocument(serial);
            // Never steal cycles mid-modeling command.
            if (activeSession.CommandCaptureDepth > 0) return;

            RhinoApp.Idle -= WarmWhenIdle;
            lock (Scheduled) Scheduled.Remove(key);

            var activeDoc = RhinoDoc.FromRuntimeSerialNumber(serial);
            if (activeDoc is null) return;
            if (string.IsNullOrEmpty(activeSession.ProjectId)
                || !string.Equals(activeSession.ProjectId, projectId, StringComparison.Ordinal))
                return;

            try
            {
                var resolved = IdRemapStore.ResolveRecord(projectId, recordId);

                // Local ground-truth snapshot only — never Core Pull/GetResult on Idle.
                // After-Seal path may still capture the live tip for Land recover.
                if (string.Equals(reason, "seal", StringComparison.Ordinal)
                    && !SelfLearnService.HasRecoverableGeometry(projectId, resolved)
                    && !SelfLearnService.HasRecoverableGeometry(projectId, recordId)
                    && (string.Equals(activeSession.TimelineHead, recordId, StringComparison.Ordinal)
                        || string.Equals(activeSession.TimelineHead, resolved, StringComparison.Ordinal)))
                {
                    SelfLearnService.CaptureGroundTruth(activeDoc, activeSession, client, resolved);
                }

                // Best-effort Core pool presence (background). Failures stay local-only Land.
                if (!CoreWatchService.IsCoreDown
                    && !activeSession.AccessPaused
                    && SelfLearnService.HasRecoverableGeometry(projectId, resolved))
                {
                    _ = OfflineGapGuards.EnsurePoolCompleteForLandAsync(client, projectId, resolved);
                }

                // Prefetch pull-configuration OFF the UI thread.
                // Idle used to call LandPullCache.Prefetch → PullConfiguration.GetResult() and
                // freeze Rhino (and feel like the whole PC hung) after the first Move.
                if (!CoreWatchService.IsCoreDown && !activeSession.AccessPaused)
                {
                    var warmClient = client;
                    var warmSession = activeSession;
                    var warmResolved = resolved;
                    _ = Task.Run(() =>
                    {
                        try
                        {
                            LandPullCache.Prefetch(warmClient, warmSession, warmResolved);
                        }
                        catch (Exception ex)
                        {
                            OooLog.Debug($"OOO Land pull warm skipped: {ex.Message}");
                        }
                    });
                }

                OooLog.Debug($"OOO Land warm ({reason}): {BranchService.ShortRecordId(resolved)}");
            }
            catch (Exception ex)
            {
                OooLog.Debug($"OOO Land warm skipped: {ex.Message}");
            }
        }

        RhinoApp.Idle += WarmWhenIdle;
    }
}
