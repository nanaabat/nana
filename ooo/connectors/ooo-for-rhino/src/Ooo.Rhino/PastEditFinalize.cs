using Ooo.Client;
using Rhino;
using Rhino.DocObjects;

namespace Ooo.Rhino;

/// <summary>Shared post-submit handling for past-edit branch/merge modes.</summary>
internal static class PastEditFinalize
{
    internal static string Apply(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        BranchService.WriteTarget target,
        string headAfterSubmit,
        string? landLabel)
    {
        session.TimelineId = target.Timeline;
        var head = headAfterSubmit;

        if (target.ReplaysParentFuture && !string.IsNullOrEmpty(target.ParentHeadBeforeEdit))
        {
            head = MergeReplayService.ReplayParentFuture(
                client,
                session.ProjectId!,
                target.ReplaySourceTimeline,
                target.ForkRecordId,
                target.ParentHeadBeforeEdit,
                head,
                target.Timeline,
                session.Actor ?? "rhino-user");
        }

        session.TimelineHead = head;
        session.ViewingRecordId = head;
        session.LandedRecordId = null;
        session.LandedRecordLabel = null;
        session.HistoryPreviewActive = false;
        session.ClearPastEditBase();

        if (target.Mode == BranchService.PastEditMode.ExploreBranch)
        {
            // HARD LOCK: BranchExplore never rebuilds - viewport already has fork + this edit.
            session.LandedRecordLabel = landLabel;
            ResyncFingerprintsFromDoc(doc, session, client);
            RhinoApp.WriteLine(
                "OOO: BranchExplore kept your viewport (geometry hard lock). "
                + "History panel Land remains available if you scrub later.");
            HistoryPanelHost.RefreshAll();
        }
        else if (target.Mode is not BranchService.PastEditMode.None)
        {
            // StayOnMain / BranchMerge: Land only to show replayed future. If tip already
            // matches head (no later replay applied in Core), keep the canvas.
            session.LandedRecordLabel = landLabel;
            var land = GeometryLock.LandUnlessAlreadyAtTip(
                doc, session, client, head, reason: "Time Machine merge");
            if (!land.Ok)
                RhinoApp.WriteLine($"OOO: land after past-edit failed: {land.Error}");
            else if (land.Applied == 0)
                ResyncFingerprintsFromDoc(doc, session, client);

            HistoryPanelHost.RefreshAll();
        }

        return head;
    }

    private static void ResyncFingerprintsFromDoc(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client)
    {
        foreach (var id in session.TrackedObjectIds)
        {
            if (!session.TryGetObject(id, out var st) || string.IsNullOrEmpty(st.NodeId)) continue;
            if (doc.Objects.FindId(id) is not RhinoObject { IsDeleted: false } obj) continue;
            CaptureService.RefreshGeometryFingerprintAfterLand(doc, session, client, obj, st.NodeId!);
        }
    }
}
