using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>ORWD 2A — proactive explore branch from main Now.</summary>
[Guid("A0B1C2D3-E4F5-4678-9012-3456789ABCDE")]
public class OooNewExploreCommand : Command
{
    public override string EnglishName => "OooNewExplore";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        if (!OooRhinoFeature.ForwardEnabled)
        {
            RhinoApp.WriteLine("OOO ORWD explore requires ORWD Setup (Esi → /echo Step 2) or OOO_FORWARD=1.");
            return Result.Nothing;
        }

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            RhinoApp.WriteLine("OOO client not initialized.");
            return Result.Failure;
        }

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        var result = ExploreService.CreateFromCurrent(doc, session, plugin.Client, interactiveName: mode != RunMode.Scripted);
        if (!result.Ok)
        {
            RhinoApp.WriteLine($"OOO explore failed: {result.Error}");
            return Result.Nothing;
        }

        HistoryPanelHost.RefreshAll();
        return Result.Success;
    }
}
