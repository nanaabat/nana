using System;
using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>Rename the active timeline branch (creative display name in the History panel).</summary>
[Guid("A4B5C6D7-E8F9-4012-A3B4-C5D6E7F8091A")]
public class OooRenameBranchCommand : Command
{
    public override string EnglishName => "OooRenameBranch";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        if (!OooRhinoFeature.EchoBranchEnabled)
        {
            RhinoApp.WriteLine(
                "OOO rename branch needs Echo History (Echo 1.5 Memory or any combo that includes Echo).");
            return Result.Nothing;
        }

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            RhinoApp.WriteLine("Run OooConnect first.");
            return Result.Nothing;
        }

        if (string.Equals(session.TimelineId, "tl_main", StringComparison.Ordinal))
        {
            RhinoApp.WriteLine("OOO: main timeline cannot be renamed — switch to a branch first.");
            return Result.Nothing;
        }

        if (!BranchService.TryRenameActiveBranch(session, interactive: true))
            return Result.Cancel;

        HistoryPanelHost.RefreshAll();
        return Result.Success;
    }
}
