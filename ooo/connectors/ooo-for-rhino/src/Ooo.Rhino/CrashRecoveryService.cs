using System;
using System.Linq;
using Rhino;
using Rhino.Commands;
using Rhino.UI;

namespace Ooo.Rhino;

/// <summary>
/// After a crash Rhino often reopens as Untitled with no vault binding — prompt to recover the
/// last journal session (history still lives on OOO Core + Esi Studio).
/// </summary>
internal static class CrashRecoveryService
{
    private static bool _promptedThisRhinoSession;

    internal static void TryPromptRecoverUntitled(RhinoDoc doc)
    {
        if (_promptedThisRhinoSession) return;
        if (!string.IsNullOrWhiteSpace(doc.Path)) return;

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (!string.IsNullOrEmpty(session.ProjectId)) return;

        var entries = SessionJournal.ReadRecent(8);
        var candidate = entries.FirstOrDefault(IsRecoverableCandidate);
        if (candidate is null) return;

        _promptedThisRhinoSession = true;

        var docLabel = string.IsNullOrWhiteSpace(candidate.DocName) ? "(unsaved)" : candidate.DocName;
        var message =
            $"OOO found a recent session that may be from before Rhino closed unexpectedly:\n\n"
            + $"  {docLabel}\n"
            + $"  {candidate.RecordCount} record(s), last active {candidate.UpdatedAt}\n"
            + $"  vault {BranchService.ShortVaultId(candidate.ProjectId)}\n\n"
            + "Recover this timeline into the current document?\n"
            + "(Choose No to start a new vault - you can still run OooRecover later.)";

        var answer = Dialogs.ShowMessage(
            message,
            "OOO - recover crashed session?",
            ShowMessageButton.YesNo,
            ShowMessageIcon.Question);

        if (answer != ShowMessageResult.Yes) return;

        RhinoApp.WriteLine($"OOO: recovering session {BranchService.ShortVaultId(candidate.ProjectId)} …");
        var connect = ConnectService.Connect(doc, projectIdOverride: candidate.ProjectId, quiet: false);
        if (connect != Result.Success)
        {
            RhinoApp.WriteLine(
                "OOO: recovery connect failed. Stay signed in (Echo Setup), run OooConnect or OooVaults "
                + "to rejoin the Chronicle vault on this PC, or try OooRecover for other sessions.");
            return;
        }

        var plugin = OooRhinoPlugin.Instance;
        session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (plugin.Client is null) return;

        var target = RecoverHistory.ResolveRecoverLandTarget(
            plugin.Client, session, candidate.ProjectId, requireLocalPool: true);
        if (string.IsNullOrEmpty(target))
        {
            RhinoApp.WriteLine(
                "OOO: session found but no geometry-backed recover head on this machine — try OooRecover.");
            return;
        }

        var land = LandService.ApplySpatial(
            doc, session, plugin.Client, target, force: true, previewOnly: false);
        HistoryPanelHost.RefreshAll();
        if (!land.Ok)
        {
            RhinoApp.WriteLine($"OOO: connected to recovered vault, but land failed — {land.Error}");
            RhinoApp.WriteLine("OOO: open OOO History and pick a row → Land here, or run OooLand.");
            return;
        }

        SelfLearnService.RehydrateCorePool(plugin.Client, candidate.ProjectId, target);

        SoftSealService.TrySeal(
            session,
            target,
            $"Auto · recovered {DateTime.UtcNow:yyyy-MM-dd HH:mm}",
            skipIfAlreadySealed: true,
            quiet: true,
            kind: SoftSealService.SealKind.Crash,
            promise: SoftSealService.SealPromise.LastSyncedTip,
            doc: doc);
        SessionJournal.MarkAutoSealed(candidate.ProjectId, target);

        var merged = RecoverHistory.LoadMerged(plugin.Client, candidate.ProjectId, session.TimelineId);
        RhinoApp.WriteLine(
            $"OOO: recovered {land.Applied} object(s) from {docLabel} ({merged.Entries.Length} history row(s)). Save the .3dm to keep this identity.");
        if (land.Applied == 0)
        {
            RhinoApp.WriteLine(
                "OOO: no geometry rebuilt — try OooRecover for other sessions.");
        }
    }

    private static bool IsRecoverableCandidate(SessionJournal.Entry e)
    {
        if (string.IsNullOrWhiteSpace(e.ProjectId) || e.RecordCount <= 0) return false;
        if (e.ClosedCleanly) return false;
        if (!string.IsNullOrEmpty(SelfLearnService.BestRecoverableHead(e.ProjectId))) return true;
        if (e.GeometryRecoverable) return true;
        if (!DateTime.TryParse(e.UpdatedAt, out var at)) return true;
        return (DateTime.UtcNow - at.ToUniversalTime()).TotalHours <= 48;
    }
}
