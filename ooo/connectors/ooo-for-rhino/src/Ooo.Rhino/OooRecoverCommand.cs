using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;
using Rhino.Input;

namespace Ooo.Rhino;

/// <summary>
/// Recover OOO history when the file binding is gone — e.g. a crash reopened the CAD as Untitled, or a
/// saved file lost its sidecar anchor. Lists recent OOO sessions from the local journal, lets you attach
/// the current document to one, and lands the richest recoverable state (Core + Esi moments + local
/// ground truth / pool mirror).
/// </summary>
[Guid("2F6A9C44-7B11-4D8E-9A2F-1B3C5D7E9F00")]
public class OooRecoverCommand : Command
{
    public override string EnglishName => "OooRecover";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        var entries = SessionJournal.ReadRecent();
        if (entries.Count == 0)
        {
            RhinoApp.WriteLine("OOO: no recoverable sessions found in this machine's journal.");
            return Result.Nothing;
        }

        RhinoApp.WriteLine("OOO recoverable sessions (most recent first):");
        for (var i = 0; i < entries.Count; i++)
        {
            var e = entries[i];
            var localN = SelfLearnService.ListRecordIds(e.ProjectId).Count;
            var localNote = localN > 0 ? $", {localN} local snapshot(s)" : "";
            RhinoApp.WriteLine(
                $"  [{i + 1}] {e.DocName} — {e.RecordCount} record(s){localNote}, last {e.UpdatedAt} — {e.ProjectId}");
        }

        var index = 1;
        var res = RhinoGet.GetInteger(
            "Pick a session to recover into the current document", false, ref index, 1, entries.Count);
        if (res != Result.Success) return res;

        var chosen = entries[index - 1];
        RhinoApp.WriteLine($"OOO: attaching current document to {chosen.ProjectId} …");

        var connect = ConnectService.Connect(doc, projectIdOverride: chosen.ProjectId, quiet: false);
        if (connect != Result.Success)
        {
            RhinoApp.WriteLine("OOO: could not attach to that session.");
            return connect;
        }

        var plugin = OooRhinoPlugin.Instance;
        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (plugin.Client is null)
            return Result.Failure;

        // Prefer local/Esi-rich head over empty Core genesis after a hosted wipe.
        var target = RecoverHistory.ResolveRecoverLandTarget(plugin.Client, session, chosen.ProjectId);
        if (string.IsNullOrEmpty(target))
        {
            RhinoApp.WriteLine("OOO: attached, but no recoverable head found.");
            HistoryPanelHost.RefreshAll();
            return Result.Failure;
        }

        RhinoApp.WriteLine($"OOO: recovering to {target} …");
        var land = LandService.ApplySpatial(doc, session, plugin.Client, target, force: true, previewOnly: false);
        HistoryPanelHost.RefreshAll();

        if (!land.Ok)
        {
            RhinoApp.WriteLine($"OOO: attached, but land failed — {land.Error}");
            return Result.Failure;
        }

        var merged = RecoverHistory.LoadMerged(plugin.Client, chosen.ProjectId, session.TimelineId);
        RhinoApp.WriteLine(
            $"OOO: recovered — {land.Applied} object(s) restored, {merged.Entries.Length} history row(s) available.");
        if (land.Applied == 0 && merged.Entries.Length > 1)
        {
            RhinoApp.WriteLine(
                "OOO: history labels restored from Esi/local memory, but geometry pool blobs are missing on Core.");
            RhinoApp.WriteLine(
                "OOO: open OOO History to scrub moments. New sessions now keep a local pool mirror for crash recovery.");
        }
        else
        {
            RhinoApp.WriteLine("OOO: Save the file to keep this identity.");
        }

        return Result.Success;
    }
}
