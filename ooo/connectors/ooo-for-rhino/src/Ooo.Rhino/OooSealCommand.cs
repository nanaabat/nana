using System.Runtime.InteropServices;
using Ooo.Client;
using Rhino;
using Rhino.Commands;
using Rhino.Input;
using Rhino.Input.Custom;

namespace Ooo.Rhino;

/// <summary>Echo Seal: name the tip (or a chosen moment). Does not stop continuous capture.</summary>
[Guid("E8A1C3D5-7F90-4B2E-9D1A-6C5B4A392817")]
public class OooSealCommand : Command
{
    public override string EnglishName => "OooSeal";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            RhinoApp.WriteLine("OOO: client not ready.");
            return Result.Failure;
        }

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(session.ProjectId)
            && !ConnectPromptService.TryEnsureConnected(doc, EnglishName))
        {
            return Result.Nothing;
        }

        session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(session.ProjectId))
            return Result.Nothing;

        // Explicit Seal: remint Esi + Core bearer before Chronicle package (tip CAD presign).
        if (EsiPlatformClient.IsConfigured && !plugin.LocalDevOverrideActive)
        {
            var gate = EsiPlatformClient.EnsureConnectAllowedAsync().GetAwaiter().GetResult();
            if (!gate.Ok)
            {
                RhinoApp.WriteLine(
                    $"OOO: sign-in expired. {gate.Message ?? "Run OooConnect or Echo Setup, then Seal again."}");
                return Result.Nothing;
            }

            if (!string.IsNullOrWhiteSpace(gate.CoreToken))
                plugin.Client.SetBearerToken(gate.CoreToken);
            DocumentSession.ClearAccessPause();
        }

        // Prefer Working tip (head). Viewing a Seal span must not re-seal an old tip.
        string? recordId = null;
        try
        {
            var history = RecoverHistory.LoadMerged(
                plugin.Client, session.ProjectId!, session.TimelineId);
            session.TimelineHead = TimelineTip.MergeAfterRefresh(session.TimelineHead, history);
            recordId = history.TimelineHead ?? session.TimelineHead;
            if (string.IsNullOrEmpty(recordId) && history.Entries is { Length: > 0 } entries)
                recordId = entries[entries.Length - 1].RecordId;
        }
        catch
        {
            recordId = session.TimelineHead
                       ?? session.ViewingRecordId
                       ?? session.LandedRecordId;
        }

        if (string.IsNullOrEmpty(recordId))
        {
            RhinoApp.WriteLine("OOO: nothing to seal yet. Model a bit, then try again.");
            return Result.Nothing;
        }

        var existing = SealStore.NameFor(session.ProjectId!, recordId);
        var defaultName = existing ?? session.LandedRecordLabel ?? "Sealed tip";

        string name;
        if (mode == RunMode.Scripted)
        {
            name = defaultName;
        }
        else
        {
            var gs = new GetString();
            gs.SetCommandPrompt("Seal name (milestone on this moment)");
            gs.SetDefaultString(defaultName);
            gs.AcceptNothing(true);
            var get = gs.Get();
            if (get == GetResult.Cancel) return Result.Cancel;
            name = get == GetResult.Nothing ? defaultName : gs.StringResult().Trim();
        }

        if (!SoftSealService.TrySeal(session, recordId, name, doc: doc))
        {
            RhinoApp.WriteLine("OOO: seal name cannot be empty.");
            return Result.Nothing;
        }

        RhinoApp.WriteLine($"OOO: OooSeal \"{name.Trim()}\" is on the Seals list.");
        return Result.Success;
    }
}
