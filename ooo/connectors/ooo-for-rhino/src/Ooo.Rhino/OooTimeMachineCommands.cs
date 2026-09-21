using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>
/// Explicit Time Machine human gate. No auto GetOption popup on Seal/Moment travel.
/// Travel to a past Seal/Moment, run one of these, then edit.
/// </summary>
[Guid("A1B2C3D4-E5F6-4789-A012-3456789ABC01")]
[CommandStyle(Style.Hidden)]
public class OooStayOnMainCommand : Command
{
    public override string EnglishName => "OooStayOnMain";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) =>
        TimeMachineCommands.Arm(doc, BranchService.PastEditMode.MergeOnParent, "StayOnMain");
}

[Guid("A1B2C3D4-E5F6-4789-A012-3456789ABC02")]
[CommandStyle(Style.Hidden)]
public class OooBranchMergeCommand : Command
{
    public override string EnglishName => "OooBranchMerge";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) =>
        TimeMachineCommands.Arm(doc, BranchService.PastEditMode.MergeOnBranch, "BranchMerge");
}

[Guid("A1B2C3D4-E5F6-4789-A012-3456789ABC03")]
[CommandStyle(Style.Hidden)]
public class OooBranchExploreCommand : Command
{
    public override string EnglishName => "OooBranchExplore";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) =>
        TimeMachineCommands.Arm(doc, BranchService.PastEditMode.ExploreBranch, "BranchExplore");
}

internal static class TimeMachineCommands
{
    internal static Result Arm(RhinoDoc doc, BranchService.PastEditMode mode, string label)
    {
        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            OooLog.Line("OOO: Connect first (dc).");
            return Result.Nothing;
        }

        if (!session.HistoryPreviewActive
            || string.IsNullOrEmpty(BranchService.ResolvePastEditBase(session, session.TimelineHead)))
        {
            OooLog.Line(
                $"OOO: {label} needs a past Seal/Moment first. "
                + $"Hover or click-travel in History, then run {label} "
                + "(aliases: StayOnMain / BranchMerge / BranchExplore / MakeBranch / Join).");
            return Result.Nothing;
        }

        session.PendingPastEditMode = mode;
        var baseLabel = session.LandedRecordLabel
            ?? session.PastEditBaseLabel
            ?? BranchService.ShortRecordId(session.PastEditBaseRecordId ?? session.LandedRecordId ?? "");
        OooLog.Line(
            $"OOO: {label} armed at \"{baseLabel}\". Edit now — that choice applies (no popup). "
            + "Esc/cancel path: tip append without branching.");
        return Result.Success;
    }
}
