using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>Echo / ORWD — explore branch from main Now (Zip / Merge ↑ marries back).</summary>
[Guid("A0B1C2D3-E4F5-4678-9012-3456789ABCDE")]
[CommandStyle(Style.Hidden)]
public class OooNewExploreCommand : Command
{
    public override string EnglishName => "OooNewExplore";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        if (!OooRhinoFeature.EchoBranchEnabled)
        {
            OooLog.Line(
                "OOO explore needs Echo History (Echo 1.5 Memory or a combo with Echo). Select that host model, then Connect (dc).");
            return Result.Nothing;
        }

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            OooLog.Line("OOO client not initialized.");
            return Result.Failure;
        }

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        var result = ExploreService.CreateFromCurrent(doc, session, plugin.Client, interactiveName: mode != RunMode.Scripted);
        if (!result.Ok)
        {
            OooLog.Line($"OOO explore failed: {result.Error}");
            return Result.Nothing;
        }

        HistoryPanelHost.RefreshAll();
        return Result.Success;
    }
}
