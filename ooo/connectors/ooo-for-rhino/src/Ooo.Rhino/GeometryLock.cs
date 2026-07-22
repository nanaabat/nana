using System;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Hard lock: Seal / Knife / Fork / Branch must never misplace canvas geometry.
/// Only explicit History travel (Open moments, Land here, Return to latest) and
/// past-edit merge finalize (StayOnMain / BranchMerge replay) may call Land.
/// </summary>
internal static class GeometryLock
{
    internal const string Rule =
        "Seal, Knife, Fork, and Branch never rebuild the canvas when the viewport "
        + "already shows that tip. Land only on explicit travel.";

    /// <summary>
    /// True when the Working tip is this record and we are not previewing an older moment.
    /// In that case Write3dm / Seal / Knife / Fork must keep the current Rhino objects.
    /// </summary>
    internal static bool ViewportAlreadyAtTip(DocumentSession session, string? recordId)
    {
        if (string.IsNullOrWhiteSpace(recordId)) return false;
        if (string.IsNullOrWhiteSpace(session.TimelineHead)) return false;
        if (!string.Equals(session.TimelineHead, recordId, StringComparison.Ordinal))
            return false;

        // Scrubbing / Seal span preview into the past is not "at tip Working".
        if (session.HistoryPreviewActive
            && !string.IsNullOrEmpty(session.LandedRecordId)
            && !string.Equals(session.LandedRecordId, session.TimelineHead, StringComparison.Ordinal))
            return false;

        return true;
    }

    /// <summary>
    /// Land only when the viewport is not already the tip. Returns a successful no-op
    /// LandResult when skipped (Ok=true, Applied=0).
    /// </summary>
    internal static LandService.LandResult LandUnlessAlreadyAtTip(
        RhinoDoc doc,
        DocumentSession session,
        Ooo.Client.OooHttpClient client,
        string recordId,
        string reason)
    {
        if (ViewportAlreadyAtTip(session, recordId))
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
}
