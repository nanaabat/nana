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
            // Explore: the document already shows fork pose + the user's first edit.
            // Force-landing from Core can wipe that exact state when a prior Land left stale
            // shape fingerprints and Capture wrote spurious geometry.modified deltas.
            session.LandedRecordLabel = landLabel;
            ResyncFingerprintsFromDoc(doc, session, client);
            RhinoApp.WriteLine(
                "OOO: explore branch kept your viewport (fork + this edit). "
                + "History panel Land remains available if you scrub later.");
            HistoryPanelHost.RefreshAll();
        }
        else if (target.Mode is not BranchService.PastEditMode.None)
        {
            session.LandedRecordLabel = landLabel;
            var land = LandService.ApplySpatial(doc, session, client, head, force: true);
            if (!land.Ok)
                RhinoApp.WriteLine($"OOO: land after past-edit failed: {land.Error}");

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
