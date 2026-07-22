using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;
using Rhino.Input;

namespace Ooo.Rhino;

/// <summary>
/// Recover OOO history after a crash or lost binding (Untitled reopen, deleted sidecar).
/// Lists recent sessions from the local journal only. To open an Esi-linked vault by name,
/// use <see cref="OooVaultsCommand"/>.
/// </summary>
[Guid("2F6A9C44-7B11-4D8E-9A2F-1B3C5D7E9F00")]
public class OooRecoverCommand : Command
{
    public override string EnglishName => "OooRecover";

    private sealed class Candidate
    {
        public string ProjectId { get; init; } = "";
        public string Label { get; init; } = "";
    }

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        var candidates = BuildCandidates();
        if (candidates.Count == 0)
        {
            RhinoApp.WriteLine("OOO: no recoverable crash sessions on this PC.");
            RhinoApp.WriteLine(
                "OOO: to open an existing Esi vault, run OooVaults. To start fresh, run OooConnect.");
            return Result.Nothing;
        }

        RhinoApp.WriteLine("OOO recoverable sessions (crash / unsaved on this PC):");
        for (var i = 0; i < candidates.Count; i++)
            RhinoApp.WriteLine($"  [{i + 1}] {candidates[i].Label}");

        var index = 1;
        var res = RhinoGet.GetInteger(
            "Pick a session to recover into the current document", false, ref index, 1, candidates.Count);
        if (res != Result.Success) return res;

        var chosen = candidates[index - 1];
        RhinoApp.WriteLine(
            $"OOO: recovering session {BranchService.ShortVaultId(chosen.ProjectId)} …");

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

        var target = RecoverHistory.ResolveRecoverLandTarget(plugin.Client, session, chosen.ProjectId);
        if (string.IsNullOrEmpty(target) || !SelfLearnService.HasRecoverableGeometry(chosen.ProjectId, target))
        {
            HistoryPanelHost.RefreshAll();
            RhinoApp.WriteLine(
                "OOO: attached, but no geometry-backed recover head found on this machine.");
            RhinoApp.WriteLine(
                "OOO: open History and Land a moment, or pick another row in OooRecover.");
            return Result.Failure;
        }

        RhinoApp.WriteLine($"OOO: recovering to {BranchService.ShortRecordId(target)} …");
        var land = LandService.ApplySpatial(doc, session, plugin.Client, target, force: true, previewOnly: false);
        HistoryPanelHost.RefreshAll();

        if (!land.Ok)
        {
            RhinoApp.WriteLine($"OOO: attached, but land failed - {land.Error}");
            return Result.Failure;
        }

        SelfLearnService.RehydrateCorePool(plugin.Client, chosen.ProjectId, target);

        var merged = RecoverHistory.LoadMerged(plugin.Client, chosen.ProjectId, session.TimelineId);
        RhinoApp.WriteLine(
            $"OOO: recovered - {land.Applied} object(s) restored, {merged.Entries.Length} history row(s) available.");
        if (land.Applied == 0)
        {
            RhinoApp.WriteLine(
                "OOO: land completed but no objects were rebuilt - local pool bytes may be incomplete.");
            return Result.Failure;
        }

        RhinoApp.WriteLine("OOO: Save the file to keep this identity.");

        return Result.Success;
    }

    private static List<Candidate> BuildCandidates()
    {
        var list = new List<Candidate>();
        var seen = new HashSet<string>(StringComparer.Ordinal);

        foreach (var e in SessionJournal.ReadRecent())
        {
            if (!seen.Add(e.ProjectId)) continue;
            var recoverableHead = SelfLearnService.BestRecoverableHead(e.ProjectId);
            var localN = e.LocalSnapshotCount > 0
                ? e.LocalSnapshotCount
                : SelfLearnService.ListRecordIds(e.ProjectId).Count;
            var geomNote = !string.IsNullOrEmpty(recoverableHead) || e.GeometryRecoverable
                ? ", geometry"
                : localN > 0
                    ? ", labels only"
                    : "";
            var docName = string.IsNullOrWhiteSpace(e.DocName) ? "(unsaved)" : e.DocName;
            list.Add(new Candidate
            {
                ProjectId = e.ProjectId,
                Label =
                    $"{docName} · {e.RecordCount} record(s){geomNote}, last {ShortUpdatedAt(e.UpdatedAt)} "
                    + $"({BranchService.ShortVaultId(e.ProjectId)})",
            });
        }

        return list;
    }

    private static string ShortUpdatedAt(string? updatedAt)
    {
        if (string.IsNullOrWhiteSpace(updatedAt)) return "?";
        if (DateTime.TryParse(updatedAt, null, System.Globalization.DateTimeStyles.RoundtripKind, out var dt))
            return dt.ToLocalTime().ToString("MMM d HH:mm");
        return updatedAt.Length > 16 ? updatedAt.Substring(0, 16) : updatedAt;
    }
}
