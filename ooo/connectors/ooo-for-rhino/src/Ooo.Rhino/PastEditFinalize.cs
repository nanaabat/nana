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
        session.LandedRecordLabel = landLabel;
        session.HistoryPreviewActive = false;
        session.ClearPastEditBase();

        // HARD LOCK: StayOnMain / BranchMerge / BranchExplore never rebuild the canvas.
        if (target.Mode is not BranchService.PastEditMode.None)
        {
            GeometryLock.KeepUserGeometryAfterHistoryMove(
                doc,
                session,
                client,
                target.Mode switch
                {
                    BranchService.PastEditMode.ExploreBranch => "BranchExplore",
                    BranchService.PastEditMode.MergeOnBranch => "BranchMerge",
                    BranchService.PastEditMode.MergeOnParent => "StayOnMain",
                    _ => "Time Machine",
                });
            HistoryPanelHost.RefreshAll();
        }

        return head;
    }
}
