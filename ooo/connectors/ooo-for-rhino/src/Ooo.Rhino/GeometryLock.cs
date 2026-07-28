using System;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Hard lock: Seal / Knife / Fork / Time Machine merge modes never rebuild canvas.
/// SoftSeal / Seal capture ground truth only (Idle) and must never Land or mutate the doc.
/// Explicit History travel (Seal/Moment scrub, Land here, Return to latest, Compare Looking)
/// may call Land. Zip is also explicit travel: after marry, parent updates to the child's last Seal
/// (Rhino block-update feel).
/// </summary>
internal static class GeometryLock
{
    internal const string Rule =
        "Seal, Knife, Fork, StayOnMain, BranchMerge, and BranchExplore never rebuild "
        + "the canvas. Geometry stays as the user left it. Land only on explicit travel "
        + "(Seal/Moment scrub, Land here, Zip update-to-last-Seal).";

    /// <summary>
    /// True when the Working tip is this record and we are not previewing an older moment.
    /// </summary>
    internal static bool ViewportAlreadyAtTip(DocumentSession session, string? recordId)
    {
        if (string.IsNullOrWhiteSpace(recordId)) return false;
        if (string.IsNullOrWhiteSpace(session.TimelineHead)) return false;
        if (!string.Equals(session.TimelineHead, recordId, StringComparison.Ordinal))
            return false;

        if (session.HistoryPreviewActive
            && !string.IsNullOrEmpty(session.LandedRecordId)
            && !string.Equals(session.LandedRecordId, session.TimelineHead, StringComparison.Ordinal))
            return false;

        return true;
    }

    /// <summary>
    /// True when the canvas already shows this record (Working tip, Landed here, or preview).
    /// </summary>
    internal static bool ViewportShowsRecord(DocumentSession session, string? recordId)
    {
        if (string.IsNullOrWhiteSpace(recordId)) return false;
        if (ViewportAlreadyAtTip(session, recordId)) return true;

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
            session.ViewingRecordId = recordId;
            session.HistoryPreviewActive = false;
            session.LandedRecordId = null;
            session.LandedRecordLabel = null;
            session.ClearPastEditBase();
            RhinoApp.WriteLine($"OOO: {reason} - geometry unchanged (hard lock).");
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
        RhinoApp.WriteLine($"OOO: {reason} - geometry unchanged (hard lock).");
        foreach (var id in session.TrackedObjectIds)
        {
            if (!session.TryGetObject(id, out var st) || string.IsNullOrEmpty(st.NodeId)) continue;
            if (doc.Objects.FindId(id) is not global::Rhino.DocObjects.RhinoObject { IsDeleted: false } obj)
                continue;
            CaptureService.RefreshGeometryFingerprintAfterLand(doc, session, client, obj, st.NodeId!);
        }
    }
}
