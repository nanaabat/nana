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
            var recoverableHead = SelfLearnService.BestRecoverableHead(e.ProjectId);
            var localN = e.LocalSnapshotCount > 0 ? e.LocalSnapshotCount : SelfLearnService.ListRecordIds(e.ProjectId).Count;
            var geomNote = !string.IsNullOrEmpty(recoverableHead) || e.GeometryRecoverable
                ? ", geometry recoverable"
                : localN > 0
                    ? ", labels only (no local pool)"
                    : "";
            RhinoApp.WriteLine(
                $"  [{i + 1}] {e.DocName} — {e.RecordCount} record(s){geomNote}, last {e.UpdatedAt} — {e.ProjectId}");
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

        // Prefer local pool-backed head over empty Core genesis after a hosted wipe.
        var target = RecoverHistory.ResolveRecoverLandTarget(plugin.Client, session, chosen.ProjectId);
        if (string.IsNullOrEmpty(target))
        {
            RhinoApp.WriteLine(
                "OOO: attached, but no geometry-backed recover head found on this machine.");
            RhinoApp.WriteLine(
                "OOO: Esi may still have labels from an older session that never finished a local snapshot.");
            HistoryPanelHost.RefreshAll();
            return Result.Failure;
        }

        if (!SelfLearnService.HasRecoverableGeometry(chosen.ProjectId, target))
        {
            RhinoApp.WriteLine(
                $"OOO: head {target} has history labels but no local geometry pool on this machine.");
            RhinoApp.WriteLine(
                "OOO: recover full shapes only when OOO was connected and captured during that session.");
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

        SelfLearnService.RehydrateCorePool(plugin.Client, chosen.ProjectId, target);

        var merged = RecoverHistory.LoadMerged(plugin.Client, chosen.ProjectId, session.TimelineId);
        RhinoApp.WriteLine(
            $"OOO: recovered — {land.Applied} object(s) restored, {merged.Entries.Length} history row(s) available.");
        if (land.Applied == 0)
        {
            RhinoApp.WriteLine(
                "OOO: land completed but no objects were rebuilt — local pool bytes may be incomplete.");
            return Result.Failure;
        }

        RhinoApp.WriteLine("OOO: Save the file to keep this identity.");

        return Result.Success;
    }
}
