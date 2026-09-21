using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;
using Rhino.Input;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>Report a wrong Land result — paid beta trust metric (1F).</summary>
[Guid("A1B2C3D4-E5F6-7890-ABCD-EF1234567890")]
[CommandStyle(Style.Hidden)]
public class OooReportWrongLandCommand : Command
{
    public override string EnglishName => "OooReportWrongLand";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            OooLog.Line("Connect (dc) first.");
            return Result.Nothing;
        }

        var gs = new global::Rhino.Input.Custom.GetString();
        gs.SetCommandPrompt("Which record landed wrong? (record id or blank for current preview)");
        gs.SetDefaultString(session.ViewingRecordId ?? session.LandedRecordId ?? "");
        if (gs.Get() != GetResult.String)
            return Result.Cancel;

        var recordId = gs.StringResult().Trim();
        if (string.IsNullOrEmpty(recordId))
            recordId = session.ViewingRecordId ?? session.LandedRecordId ?? "unknown";

        EsiPlatformClient.EmitFireAndForget("land.wrong_reported", new System.Collections.Generic.Dictionary<string, object>
        {
            ["record_id"] = recordId,
            ["project_id"] = session.ProjectId!,
        });

        OooLog.Line(
            "OOO: wrong Land reported — thank you. We use this for beta trust metrics (no geometry sent).");
        return Result.Success;
    }
}
