using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;
using Rhino.UI;

namespace Ooo.Rhino;

/// <summary>Echo Knife: same vault, new Rhino window at cut (Phase B).</summary>
[Guid("C2D3E4F5-A6B7-4890-CDEF-123456789ABC")]
public class OooKnifeCommand : Command
{
    public override string EnglishName => "Knife";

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
            RhinoApp.WriteLine("OOO: Knife needs Land (timeline travel).");
            return Result.Nothing;
        }

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            RhinoApp.WriteLine("OOO: Core client missing.");
            return Result.Nothing;
        }

        Panels.OpenPanel(HistoryPanel.PanelId);

        var cutId = session.ViewingRecordId
                    ?? session.LandedRecordId
                    ?? session.TimelineHead;
        if (string.IsNullOrEmpty(cutId))
        {
            RhinoApp.WriteLine("OOO: nothing to cut at. Model a bit or select a History row.");
            return Result.Nothing;
        }

        SoftSealService.TryNudgeBeforeKnife(session, cutId, doc);

        var result = KnifeService.KnifeAtTip(doc, session, plugin.Client, cutId);
        if (!result.Ok)
        {
            RhinoApp.WriteLine($"OOO Knife failed: {result.Error}");
            return Result.Failure;
        }

        RhinoApp.WriteLine($"Knife opened: {result.ChildPath}");
        return Result.Success;
    }
}

[Guid("C2D3E4F5-A6B7-4890-CDEF-123456789ABD")]
[CommandStyle(Style.Hidden)]
public class OooKnifeLegacyCommand : Command
{
    public override string EnglishName => "OooKnife";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) =>
        OooKnifeCommand.Run(doc, mode);
}
