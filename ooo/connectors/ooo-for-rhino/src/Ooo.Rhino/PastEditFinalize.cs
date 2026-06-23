using Ooo.Client;
using Rhino;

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

        if (target.Mode is not BranchService.PastEditMode.None)
        {
            session.LandedRecordLabel = landLabel;
            var land = LandService.ApplySpatial(doc, session, client, head, force: true);
            if (!land.Ok)
                RhinoApp.WriteLine($"OOO: land after past-edit failed: {land.Error}");

            HistoryPanelHost.RefreshAll();
        }

        return head;
    }
}
