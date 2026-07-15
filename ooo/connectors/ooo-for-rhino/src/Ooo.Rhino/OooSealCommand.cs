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
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            RhinoApp.WriteLine("OOO: run OooConnect first.");
            return Result.Nothing;
        }

        var recordId = session.ViewingRecordId
                       ?? session.LandedRecordId
                       ?? session.TimelineHead;
        if (string.IsNullOrEmpty(recordId))
        {
            try
            {
                var history = plugin.Client.GetHistoryAsync(session.ProjectId, session.TimelineId)
                    .GetAwaiter().GetResult();
                recordId = history.TimelineHead;
                if (string.IsNullOrEmpty(recordId) && history.Entries is { Length: > 0 } entries)
                    recordId = entries[entries.Length - 1].RecordId;
            }
            catch
            {
                // fall through
            }
        }

        if (string.IsNullOrEmpty(recordId))
        {
            RhinoApp.WriteLine("OOO: nothing to seal yet — model a bit, then try again.");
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

        var entry = SealStore.Upsert(session.ProjectId!, session.TimelineId, recordId, name);
        if (entry is null)
        {
            RhinoApp.WriteLine("OOO: seal name cannot be empty.");
            return Result.Nothing;
        }

        EsiPlatformClient.SyncMomentFireAndForget(
            session.ProjectId!,
            recordId,
            session.TimelineId,
            $"[seal] {entry.Name}",
            session.Actor,
            "OooSeal",
            BranchService.DisplayLabel(session.ProjectId!, session.TimelineId));

        RhinoApp.WriteLine($"OOO: sealed \"{entry.Name}\" @ {recordId}");
        HistoryPanelHost.RefreshAll();
        return Result.Success;
    }
}
