using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;
using Rhino.UI;

namespace Ooo.Rhino;

/// <summary>
/// Echo Compare: Looking vs Working on this sheet.
/// Phase A = one viewport with clear Looking / Working labels (the Phase A shape).
/// Dual / floating CAD view comes with Knife in Phase B.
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
            RhinoApp.WriteLine(
                "OOO: Compare on. This viewport shows Looking (read-only). "
                + "Working tip is held. Click History rows to Look; Back to Working restores the tip. "
                + "Run OooCompare again or Close compare in the panel.");
        }

        return Result.Success;
    }
}
