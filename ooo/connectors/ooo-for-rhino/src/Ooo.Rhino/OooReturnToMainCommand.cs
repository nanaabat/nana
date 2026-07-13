using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>ORWD 2A — exit explore and restore main timeline latest.</summary>
[Guid("B2C3D4E5-F6A7-4890-B123-456789ABCDEF")]
public class OooReturnToMainCommand : Command
{
    public override string EnglishName => "OooReturnToMain";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        if (!OooRhinoFeature.ForwardEnabled)
        {
            RhinoApp.WriteLine("OOO ORWD requires ORWD Setup (Esi → /echo Step 2) or OOO_FORWARD=1.");
            return Result.Nothing;
        }

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            RhinoApp.WriteLine("OOO client not initialized.");
            return Result.Failure;
        }

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        var result = ExploreService.ReturnToMain(doc, session, plugin.Client);
        if (!result.Ok)
        {
            RhinoApp.WriteLine($"OOO return to main failed: {result.Error}");
            return Result.Nothing;
        }

        RhinoApp.WriteLine("OOO: returned to main timeline latest.");
        HistoryPanelHost.RefreshAll();
        return Result.Success;
    }
}
