using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;
using Rhino.Input;

namespace Ooo.Rhino;

/// <summary>Land on a record — restore spatial transforms (MVP 1B).</summary>
[Guid("BD4E5F60-7182-4345-CD6E-0F1A2B3C4D5E")]
public class OooLandCommand : Command
{
    public override string EnglishName => "OooLand";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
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
            RhinoApp.WriteLine("Run OooConnect first.");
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
            gs.SetCommandPrompt("OOO record id to land on (or 'head')");
            gs.SetDefaultString(session.ViewingRecordId ?? session.TimelineHead ?? "head");
            if (gs.Get() != GetResult.String)
                return Result.Cancel;
            recordId = gs.StringResult().Trim();
            if (string.Equals(recordId, "head", System.StringComparison.OrdinalIgnoreCase))
            {
                var latest = LandService.ReturnToLatest(doc, session, plugin.Client);
                if (!latest.Ok)
                {
                    RhinoApp.WriteLine($"OOO Land failed: {latest.Error}");
                    return Result.Failure;
                }

                RhinoApp.WriteLine(
                    $"OOO Land @ latest ({latest.RecordId}): updated {latest.Applied} object(s), skipped {latest.Skipped}.");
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
            RhinoApp.WriteLine($"OOO Land failed: {result.Error}");
            return Result.Failure;
        }

        RhinoApp.WriteLine(
            $"OOO Land @ {result.RecordId}: updated {result.Applied} object(s), skipped {result.Skipped}.");
        HistoryPanelHost.RefreshAll();
        return Result.Success;
    }
}
