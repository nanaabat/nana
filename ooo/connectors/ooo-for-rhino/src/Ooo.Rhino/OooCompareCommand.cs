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
    public override string EnglishName => "Compare";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) => Run(doc, mode);

    internal static Result Run(RhinoDoc doc, RunMode mode)
    {
        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            RhinoApp.WriteLine(DoodCopy.ConnectFirst);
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
            RhinoApp.WriteLine("Compare off. Back at now.");
        }
        else
        {
            HistoryPanelHost.BeginCompare(doc);
            RhinoApp.WriteLine("Compare on. Click a moment to look. Land to stay.");
        }

        return Result.Success;
    }
}

[Guid("F1B2C3D4-5E6F-4789-A0B1-C2D3E4F50618")]
[CommandStyle(Style.Hidden)]
public class OooCompareLegacyCommand : Command
{
    public override string EnglishName => "OooCompare";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) =>
        OooCompareCommand.Run(doc, mode);
}
