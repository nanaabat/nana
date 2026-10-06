using System.Runtime.InteropServices;
using Ooo.Client;
using Rhino;
using Rhino.Commands;
using Rhino.Input;
using Rhino.Input.Custom;

namespace Ooo.Rhino;

/// <summary>Dood Seal: name the Working tip. Type ds for the short alias.</summary>
[Guid("E8A1C3D5-7F90-4B2E-9D1A-6C5B4A392817")]
public class OooSealCommand : Command
{
    public override string EnglishName => "DoodSeal";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) => Run(doc, mode);

    internal static Result Run(RhinoDoc doc, RunMode mode)
    {
        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            OooLog.Info(DoodCopy.ConnectFailed);
            OooLog.Debug("OOO: client not ready.");
            return Result.Failure;
        }

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(session.ProjectId)
            && !ConnectPromptService.TryEnsureConnected(doc, "Seal"))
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
                OooLog.Line(gate.Message ?? DoodCopy.SignInAgain);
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
            // Session tip includes local journal + new work after a past Land; History head can lag.
            session.TimelineHead = TimelineTip.MergeAfterRefresh(session.TimelineHead, history);
            recordId = session.TimelineHead ?? history.TimelineHead;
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
            OooLog.Line(DoodCopy.NothingToSeal);
            return Result.Nothing;
        }

        // Same tip already sealed: refuse. Sealing again used to overwrite the earlier Seal's
        // name (SealStore is keyed by record id). Rename is its own explicit action.
        if (SealStore.TryGet(session.ProjectId!, recordId, out var already))
        {
            OooLog.Line(SoftSealService.AlreadySealedMessage(already.Name, session.AccessPaused));
            return Result.Nothing;
        }

        var defaultName = session.LandedRecordLabel ?? DoodCopy.DefaultSealName();

        string name;
        if (mode == RunMode.Scripted)
        {
            name = defaultName;
        }
        else
        {
            var gs = new GetString();
            gs.SetCommandPrompt("Name");
            gs.SetDefaultString(defaultName);
            gs.AcceptNothing(true);
            var get = gs.Get();
            if (get == GetResult.Cancel) return Result.Cancel;
            name = get == GetResult.Nothing ? defaultName : gs.StringResult().Trim();
        }

        if (!SoftSealService.TrySeal(session, recordId, name, doc: doc))
        {
            OooLog.Line(SoftSealService.LastRefusal ?? DoodCopy.SealNeedsName);
            return Result.Nothing;
        }

        OooLog.Line($"Sealed \"{name.Trim()}\".");
        return Result.Success;
    }
}

[Guid("E8A1C3D5-7F90-4B2E-9D1A-6C5B4A392818")]
[CommandStyle(Style.Hidden)]
public class OooSealLegacyCommand : Command
{
    public override string EnglishName => "OooSeal";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) =>
        OooSealCommand.Run(doc, mode);
}
