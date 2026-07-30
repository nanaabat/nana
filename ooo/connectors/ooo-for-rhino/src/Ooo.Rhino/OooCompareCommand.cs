using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;
using Rhino.UI;

namespace Ooo.Rhino;

/// <summary>
/// Echo Compare: Looking vs Working.
/// Same sheet: any History version or Seal vs the Working tip (one viewport + labels).
/// Knifed child: Looking can be the parent tip; the other Rhino window is the second viewport.
/// </summary>
[Guid("F1B2C3D4-5E6F-4789-A0B1-C2D3E4F50617")]
public class OooCompareCommand : Command
{
    public override string EnglishName => "OooCompare";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            RhinoApp.WriteLine("OOO: run OooConnect first.");
            return Result.Nothing;
        }

        if (!OooRhinoFeature.LandEnabled)
        {
            RhinoApp.WriteLine("OOO: Compare needs Land (timeline travel).");
            return Result.Nothing;
        }

        Panels.OpenPanel(HistoryPanel.PanelId);

        if (session.CompareActive)
        {
            HistoryPanelHost.EndCompare(doc);
            RhinoApp.WriteLine("OOO: Compare off. Viewport is Working again.");
        }
        else
        {
            HistoryPanelHost.BeginCompare(doc);
            if (session.IsKnifedChild)
            {
                RhinoApp.WriteLine(
                    "OOO: Compare on (knifed). Looking = parent tip by default; Working = knife tip. "
                    + "Pick Look Seal or click any version. Zip when ready.");
            }
            else
            {
                RhinoApp.WriteLine(
                    "OOO: Compare on. Working tip is held. Click any History row or pick Look Seal "
                    + "(Seals and versions) to Look. Back to Working restores the tip.");
            }
        }

        return Result.Success;
    }
}
