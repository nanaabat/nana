using System;
using System.Collections.Generic;
using System.Diagnostics;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Hybrid Echo History API: dual-channel isolation (Working vs Echo) plus warm-cache Activate speed.
/// Capture feeds Echo; Show updates Echo stage only; Land is the sole Echo ΓåÆ Working write.
/// </summary>
internal static class EchoHistory
{
    internal enum ShowMode
    {
        Preview,
        Commit,
    }

    internal enum ShowStatus
    {
        Ready,
        Warming,
        Landed,
        Failed,
    }

    internal sealed class ShowResult
    {
        public ShowStatus Status { get; init; }
        public long ElapsedMs { get; init; }
        public string Path { get; init; } = "";
        public string? Error { get; init; }
        public LandService.LandResult? Land { get; init; }
    }

    internal const string Rule =
        "EchoHistory: Show(Preview) never Lands and never mutates Working geometry. "
        + "Warm cache Activate is Echo-only. Land is the sole EchoΓåÆWorking write. "
        + "Seals and Moments share Show(record). "
        + "Clear exits Echo stage (restore Working, hide cache, rebind identity). "
        + "Seal must Clear before naming the tip — flags-only resume is not enough.";

    /// <summary>
    /// Present history geometry for a Seal tip or Moment. Preview uses warm Activate only;
    /// Commit may cold Land when the cache misses.
    /// </summary>
    internal static ShowResult Show(
        RhinoDoc doc,
        DocumentSession session,
        string recordId,
        ShowMode mode,
        Func<string, string, bool, bool, LandService.LandResult?>? landCommit = null,
        string label = "")
    {
        if (doc is null || session is null || string.IsNullOrEmpty(session.ProjectId)
            || string.IsNullOrEmpty(recordId))
        {
            return new ShowResult { Status = ShowStatus.Failed, Error = "no session", Path = "none" };
        }

        var vaultId = session.ProjectId!;
        var resolved = SelfLearnService.ResolveRecordId(vaultId, recordId);

        // A: warm Activate (~0s). Tip Activate restores Working (no tip-cache overlay).
        if (SealGeometryCache.TryActivate(doc, session, resolved, out var swapMs)
            || (!string.Equals(resolved, recordId, StringComparison.Ordinal)
                && SealGeometryCache.TryActivate(doc, session, recordId, out swapMs)))
        {
            return new ShowResult
            {
                Status = ShowStatus.Ready,
                ElapsedMs = swapMs,
                Path = "cache",
            };
        }

        // B: genesis(hash) * matrix from in-memory shapes (Moments feel). Same materializer as
        // Land and the warm queue; never derives pose from another cache set, never touches Working.
        if (SealGeometryCache.TryMaterializeScrub(doc, session, resolved, out var cloneMs)
            || (!string.Equals(resolved, recordId, StringComparison.Ordinal)
                && SealGeometryCache.TryMaterializeScrub(doc, session, recordId, out cloneMs)))
        {
            return new ShowResult
            {
                Status = ShowStatus.Ready,
                ElapsedMs = cloneMs,
                Path = "genesis_clone",
            };
        }

        // Preview: prefetch and wait; never cold Land (geometry hard lock).
        if (mode == ShowMode.Preview)
        {
            SealWarmQueue.Enqueue(doc, session, resolved, SealWarmQueue.Priority.Hover);
            session.ViewingRecordId = resolved;
            return new ShowResult
            {
                Status = ShowStatus.Warming,
                Path = "warm",
            };
        }

        // Commit: cancel warm race, cold Land, promote viewport into cache.
        SealWarmQueue.CancelRecord(vaultId, resolved);
        SealWarmQueue.CancelRecord(vaultId, recordId);
        var sw = Stopwatch.StartNew();
        LandService.LandResult? land;
        if (landCommit is not null)
            land = landCommit(resolved, label, true, false);
        else
        {
            var client = OooRhinoPlugin.Instance?.Client;
            if (client is null)
                return new ShowResult { Status = ShowStatus.Failed, Error = "no client", Path = "cold" };
            land = LandService.ApplySpatial(doc, session, client, resolved, force: true, previewOnly: false);
        }

        sw.Stop();
        if (land is not { Ok: true })
        {
            return new ShowResult
            {
                Status = ShowStatus.Failed,
                ElapsedMs = sw.ElapsedMilliseconds,
                Path = "cold",
                Error = land?.Error ?? "land failed",
                Land = land,
            };
        }

        SealGeometryCache.PromoteFromViewport(doc, session, resolved);
        return new ShowResult
        {
            Status = ShowStatus.Landed,
            ElapsedMs = sw.ElapsedMilliseconds,
            Path = "cold",
            Land = land,
        };
    }

    internal static void Prefetch(
        RhinoDoc doc,
        DocumentSession session,
        string recordId,
        IEnumerable<string>? neighbors = null)
    {
        if (doc is null || session is null || string.IsNullOrEmpty(session.ProjectId)
            || string.IsNullOrEmpty(recordId))
            return;

        var vaultId = session.ProjectId!;
        var resolved = SelfLearnService.ResolveRecordId(vaultId, recordId);
        SealWarmQueue.Enqueue(doc, session, resolved, SealWarmQueue.Priority.Neighbor);
        if (neighbors is null) return;
        foreach (var n in neighbors)
        {
            if (string.IsNullOrEmpty(n)) continue;
            var id = SelfLearnService.ResolveRecordId(vaultId, n);
            if (string.Equals(id, resolved, StringComparison.Ordinal)) continue;
            SealWarmQueue.Enqueue(doc, session, id, SealWarmQueue.Priority.Neighbor);
        }
    }

    /// <summary>
    /// One exit door from Echo preview: restore Working visibility, hide cache, rebind
    /// node→Working Guids, clear sticky flags. Seal / ← Seals / tip resume must use this —
    /// never flags-only (that left parked Working + visible cache after Seal).
    /// </summary>
    internal static void Clear(RhinoDoc doc, DocumentSession session)
    {
        if (doc is null || session is null) return;
        SealGeometryCache.RestoreWorking(doc, session);
        session.HistoryPreviewActive = false;
        session.ViewingRecordId = session.TimelineHead;
        session.LandedRecordId = null;
        session.LandedRecordLabel = null;
        session.PendingPastEditMode = null;
        session.ClearPastEditBase();
        CaptureService.CancelPendingPastEdit("echo clear");
    }

    /// <summary>Called when a warm build finishes; Activate if user is still viewing that record.</summary>
    internal static void OnWarmReady(RhinoDoc doc, DocumentSession session, string recordId)
    {
        if (doc is null || session is null || string.IsNullOrEmpty(recordId)) return;
        if (string.IsNullOrEmpty(session.ProjectId)) return;
        var viewing = session.ViewingRecordId;
        if (string.IsNullOrEmpty(viewing)) return;

        var vaultId = session.ProjectId!;
        var resolved = SelfLearnService.ResolveRecordId(vaultId, recordId);
        var viewingResolved = SelfLearnService.ResolveRecordId(vaultId, viewing);
        if (!string.Equals(viewingResolved, resolved, StringComparison.Ordinal)
            && !string.Equals(viewing, recordId, StringComparison.Ordinal))
            return;

        SealGeometryCache.TryActivate(doc, session, resolved, out _);
    }

    internal static bool SelfTestApiPolicy()
    {
        if (Rule.IndexOf("never Lands", StringComparison.OrdinalIgnoreCase) < 0) return false;
        if (Rule.IndexOf("never mutates Working", StringComparison.OrdinalIgnoreCase) < 0) return false;
        if (Rule.IndexOf("sole Echo", StringComparison.OrdinalIgnoreCase) < 0) return false;
        if (Rule.IndexOf("Clear exits Echo stage", StringComparison.OrdinalIgnoreCase) < 0)
            return false;
        if (Rule.IndexOf("Seal must Clear", StringComparison.OrdinalIgnoreCase) < 0) return false;
        // Clone-on-write transform scrub is allowed for Preview (Moments); Working still immutable.
        if (!SealGeometryCache.PreviewMayTransformScrub) return false;
        if (SealGeometryCache.MayMutateGeometryForScrub(false)) return false;
        return DocumentSession.SelfTestEchoIdentityRemap();
    }
}
