using System;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Hard lock: Seal / Knife / Fork / Time Machine merge modes never rebuild canvas.
/// SoftSeal / Seal capture ground truth only (Idle) and must never Land or mutate the doc.
/// Scrub (hover, ↑↓, open Seal span, Look Seal outside Compare) is cache/warm only —
/// never cold Land and never Transform/Replace Working tip geometry.
/// Explicit travel may Land: click travel, Land here, Return to latest, Compare Looking,
/// Zip (marry + update drawing to the child's last Seal — Rhino block-update feel).
/// Scrub may hide Working (visibility) and Transform only tagged SealGeometryCache objects.
/// </summary>
internal static class GeometryLock
{
    internal const string Rule =
        "Seal, Knife, Fork, StayOnMain, BranchMerge, and BranchExplore never rebuild "
        + "the canvas. Geometry stays as the user left it. Scrub (hover/↑↓/open Seal) "
        + "never cold Lands and never Transforms Working — only warm cache duplicates. "
        + "Land only on explicit travel (click, Land here, Compare Looking, Zip). "
        + "Seal exits Echo stage via EchoHistory.Clear (restore Working, never flags-only).";

    /// <summary>Pure policy checks for OooSelfTest.</summary>
    internal static bool SelfTestHardLockPolicy()
    {
        // Working must never be mutable for scrub; cache objects may.
        if (SealGeometryCache.MayMutateGeometryForScrub(false)) return false;
        if (!SealGeometryCache.MayMutateGeometryForScrub(true)) return false;
        if (Rule.IndexOf("never rebuild", StringComparison.OrdinalIgnoreCase) < 0) return false;
        if (Rule.IndexOf("never Transforms Working", StringComparison.OrdinalIgnoreCase) < 0)
            return false;
        if (Rule.IndexOf("never cold Lands", StringComparison.OrdinalIgnoreCase) < 0)
            return false;
        if (Rule.IndexOf("EchoHistory.Clear", StringComparison.OrdinalIgnoreCase) < 0)
            return false;
        if (!EchoHistory.SelfTestApiPolicy()) return false;
        var historicalLand = new DocumentSession
        {
            TimelineHead = "record_head",
            LandedRecordId = "record_past",
            HistoryPreviewActive = false,
        };
        if (ViewportAlreadyAtTip(historicalLand, "record_head")) return false;
        historicalLand.LandedRecordId = null;
        if (!ViewportAlreadyAtTip(historicalLand, "record_head")) return false;
        if (LandService.ShouldSkipRebuild(
                force: true,
                lastLandSkipped: 0,
                viewportAlreadyAtTip: true,
                viewportShowsRecord: true))
            return false;
        if (!LandService.ShouldSkipRebuild(
                force: false,
                lastLandSkipped: 0,
                viewportAlreadyAtTip: true,
                viewportShowsRecord: true))
            return false;

        // Canvas truth: after a committed past Land, the tip is NOT on the canvas even when
        // every legacy flag has been cleared (this was the "Already at tip shows 2 crosses" bug).
        var pastLand = new DocumentSession { TimelineHead = "record_head" };
        pastLand.SetCanvasWorking("record_past");
        pastLand.LandedRecordId = null;
        pastLand.HistoryPreviewActive = false;
        if (ViewportAlreadyAtTip(pastLand, "record_head")) return false;
        if (ViewportShowsRecord(pastLand, "record_head")) return false;
        if (!ViewportShowsRecord(pastLand, "record_past")) return false;
        return SealGeometryCache.SelfTestHardLockPolicy();
    }

    /// <summary>
    /// True when the Working tip is this record and we are not previewing an older moment.
    /// </summary>
    internal static bool ViewportAlreadyAtTip(DocumentSession session, string? recordId)
    {
        if (string.IsNullOrWhiteSpace(recordId)) return false;
        if (string.IsNullOrWhiteSpace(session.TimelineHead)) return false;
        if (!string.Equals(session.TimelineHead, recordId, StringComparison.Ordinal))
            return false;

        // Canvas truth: Working must physically be this record (DocumentSession.CanvasTruthRule).
        if (!session.WorkingIs(recordId)) return false;

        // A committed historical Land also sets HistoryPreviewActive=false. LandedRecordId is
        // therefore the authoritative indication that Working is still on an older record.
        if (!string.IsNullOrEmpty(session.LandedRecordId)
            && !string.Equals(session.LandedRecordId, session.TimelineHead, StringComparison.Ordinal))
            return false;

        // An Echo stage (parked Working + visible cache) means the canvas is not Working right now.
        if (session.HistoryPreviewActive) return false;

        return true;
    }

    /// <summary>
    /// True when the canvas already shows this record (Working tip, Landed here, or preview).
    /// </summary>
    internal static bool ViewportShowsRecord(DocumentSession session, string? recordId)
    {
        if (string.IsNullOrWhiteSpace(recordId)) return false;
        if (ViewportAlreadyAtTip(session, recordId)) return true;

        // Working physically is this record and no Echo stage hides it.
        if (!session.HistoryPreviewActive && session.WorkingIs(recordId)) return true;

        if (!string.IsNullOrEmpty(session.LandedRecordId)
            && string.Equals(session.LandedRecordId, recordId, StringComparison.Ordinal))
            return true;

        if (session.HistoryPreviewActive
            && !string.IsNullOrEmpty(session.ViewingRecordId)
            && string.Equals(session.ViewingRecordId, recordId, StringComparison.Ordinal))
            return true;

        return false;
    }

    /// <summary>
    /// Hard lock gate: refuse rather than Land.
    /// </summary>
    internal static bool TryRequireViewportShows(
        DocumentSession session,
        string recordId,
        string reason,
        out string? error)
    {
        if (ViewportShowsRecord(session, recordId))
        {
            error = null;
            return true;
        }

        error =
            $"{reason} hard lock: canvas is not that moment. "
            + "Land it in History first, then run the command (geometry stays yours).";
        return false;
    }

    /// <summary>
    /// Land only when the viewport is not already showing the record.
    /// Prefer <see cref="TryRequireViewportShows"/> for Seal/Knife/Zip/Fork/merge verbs.
    /// </summary>
    internal static LandService.LandResult LandUnlessAlreadyAtTip(
        RhinoDoc doc,
        DocumentSession session,
        Ooo.Client.OooHttpClient client,
        string recordId,
        string reason)
    {
        if (ViewportShowsRecord(session, recordId))
        {
            // Only claim "Working is this record" when it physically is; an Echo stage overlay
            // that shows the record keeps its stage flags (DocumentSession.CanvasTruthRule).
            if (session.WorkingIs(recordId))
                session.SetCanvasWorking(recordId);
            else
                session.ViewingRecordId = recordId;
            OooLog.Line($"OOO: {reason} - geometry unchanged (hard lock).");
            return new LandService.LandResult(true, 0, 0, recordId, null);
        }

        return LandService.ApplySpatial(doc, session, client, recordId, force: true, previewOnly: false);
    }

    /// <summary>
    /// After Zip / StayOnMain / BranchMerge: history moved in Core; keep canvas bytes.
    /// </summary>
    internal static void KeepUserGeometryAfterHistoryMove(
        RhinoDoc doc,
        DocumentSession session,
        Ooo.Client.OooHttpClient client,
        string reason)
    {
        OooLog.Line($"OOO: {reason} - geometry unchanged (hard lock).");
        foreach (var id in session.TrackedObjectIds)
        {
            if (!session.TryGetObject(id, out var st) || string.IsNullOrEmpty(st.NodeId)) continue;
            if (doc.Objects.FindId(id) is not global::Rhino.DocObjects.RhinoObject { IsDeleted: false } obj)
                continue;
            CaptureService.RefreshGeometryFingerprintAfterLand(doc, session, client, obj, st.NodeId!);
        }
    }
}
