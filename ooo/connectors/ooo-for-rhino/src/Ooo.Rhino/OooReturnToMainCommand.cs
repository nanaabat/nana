using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>Echo: exit explore and show main latest (does not merge; use Zip / Merge ↑).</summary>
[Guid("B2C3D4E5-F6A7-4890-B123-456789ABCDEF")]
[CommandStyle(Style.Hidden)]
public class OooReturnToMainCommand : Command
{
    public override string EnglishName => "OooReturnToMain";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        if (!OooRhinoFeature.EchoBranchEnabled)
        {
            OooLog.Line(
                "OOO return to main needs Echo History (Echo 1.5 Memory or any combo that includes Echo).");
            return Result.Nothing;
        }

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            OooLog.Line("OOO client not initialized.");
            return Result.Failure;
        }

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        var result = ExploreService.ReturnToMain(doc, session, plugin.Client);
        if (!result.Ok)
        {
            OooLog.Line($"OOO return to main failed: {result.Error}");
            return Result.Nothing;
        }

        OooLog.Line(
            "OOO: returned to main latest. Explore left on Core (not merged). "
            + "Zip or Merge ↑ from the child sheet to marry work back.");
        HistoryPanelHost.RefreshAll();
        return Result.Success;
    }
}
