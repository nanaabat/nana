using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;
using Rhino.Input;

namespace Ooo.Rhino;

/// <summary>Land on a record — restore spatial transforms (MVP 1B).</summary>
[Guid("BD4E5F60-7182-4345-CD6E-0F1A2B3C4D5E")]
public class OooLandCommand : Command
{
    public override string EnglishName => "Land";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) => Run(doc, mode);

    internal static Result Run(RhinoDoc doc, RunMode mode)
    {
        if (!OooRhinoFeature.LandEnabled)
        {
            RhinoApp.WriteLine("OOO Land is disabled during MVP 1A. Set OOO_MVP1B=1 for Land testing.");
            return Result.Nothing;
        }

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            RhinoApp.WriteLine("OOO client not initialized.");
            return Result.Failure;
        }

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            RhinoApp.WriteLine(DoodCopy.ConnectFirst);
            return Result.Nothing;
        }

        string recordId;
        if (!string.IsNullOrEmpty(session.ViewingRecordId) && mode == RunMode.Interactive)
        {
            recordId = session.ViewingRecordId;
        }
        else
        {
            var gs = new global::Rhino.Input.Custom.GetString();
            gs.SetCommandPrompt("Stay at this moment, or Latest");
            gs.SetDefaultString(session.ViewingRecordId ?? session.TimelineHead ?? "head");
            if (gs.Get() != GetResult.String)
                return Result.Cancel;
            recordId = gs.StringResult().Trim();
            if (string.Equals(recordId, "head", System.StringComparison.OrdinalIgnoreCase)
                || string.Equals(recordId, "Latest", System.StringComparison.OrdinalIgnoreCase))
            {
                var latest = LandService.ReturnToLatest(doc, session, plugin.Client);
                if (!latest.Ok)
                {
                    RhinoApp.WriteLine($"Land failed: {latest.Error}");
                    return Result.Failure;
                }

                RhinoApp.WriteLine("Back at latest.");
                HistoryPanelHost.RefreshAll();
                return Result.Success;
            }
        }

        // OooLand is an explicit travel request. Do not let preview/session flags short-circuit
        // the rebuild; every other explicit Land entry point already uses force: true.
        var result = LandService.ApplySpatial(
            doc, session, plugin.Client, recordId, force: true, previewOnly: false);
        if (!result.Ok)
        {
            RhinoApp.WriteLine($"Land failed: {result.Error}");
            return Result.Failure;
        }

        RhinoApp.WriteLine("Landed.");
        HistoryPanelHost.RefreshAll();
        return Result.Success;
    }
}

[Guid("BD4E5F60-7182-4345-CD6E-0F1A2B3C4D5F")]
[CommandStyle(Style.Hidden)]
public class OooLandLegacyCommand : Command
{
    public override string EnglishName => "OooLand";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) =>
        OooLandCommand.Run(doc, mode);
}
