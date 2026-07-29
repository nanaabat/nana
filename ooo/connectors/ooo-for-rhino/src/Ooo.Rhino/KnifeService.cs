using System;
using System.Diagnostics;
using System.IO;
using Eto.Forms;
using Ooo.Client;
using Rhino;
using Rhino.FileIO;
using RhinoEtoApp = Rhino.UI.RhinoEtoApp;

namespace Ooo.Rhino;

/// <summary>
/// Echo Knife (Phase B): same vault, new Rhino window, geometry at cut, soft link until Zip.
/// </summary>
internal static class KnifeService
{
    internal sealed class KnifeResult
    {
        public bool Ok { get; }
        public string? ChildPath { get; }
        public string? ChildTimelineId { get; }
        public string? Error { get; }

        private KnifeResult(bool ok, string? childPath, string? childTimelineId, string? error)
        {
            Ok = ok;
            ChildPath = childPath;
            ChildTimelineId = childTimelineId;
            Error = error;
        }

        public static KnifeResult Fail(string error) => new(false, null, null, error);
        public static KnifeResult Success(string childPath, string childTimelineId) =>
            new(true, childPath, childTimelineId, null);
    }

    /// <summary>
    /// Cut at tip (or selected record), write child sheet, open new Rhino, keep same vault.
    /// </summary>
    public static KnifeResult KnifeAtTip(
        RhinoDoc parentDoc,
        DocumentSession session,
        OooHttpClient client,
        string cutRecordId,
        string? displayName = null)
    {
        if (string.IsNullOrEmpty(session.ProjectId))
            return KnifeResult.Fail("Connect first (OooConnect).");
        if (string.IsNullOrWhiteSpace(cutRecordId))
            return KnifeResult.Fail("No cut record (model or select a History row).");

        if (!TryEnsureParentSheetSaved(parentDoc, session, client, out var saveError))
            return KnifeResult.Fail(saveError ?? "Save the parent sheet (.3dm) before Knife.");

        if (!GeometryLock.TryRequireViewportShows(
                session, cutRecordId, "Knife", out var lockError))
            return KnifeResult.Fail(lockError ?? GeometryLock.Rule);

        var knifeId = BranchService.NewKnifeId();
        var suggested = BranchNaming.Sanitize(displayName)
                        ?? BranchNaming.SuggestExplore(session.LandedRecordLabel ?? "Now", session.ProjectId, knifeId)
                        ?? "knife";

        var parentPath = parentDoc.Path!;
        var dir = Path.GetDirectoryName(parentPath)!;
        var baseName = Path.GetFileNameWithoutExtension(parentPath);
        var childName = $"{baseName}-knife-{knifeId.Replace("tl_knife_", "")}.3dm";
        var childPath = Path.Combine(dir, childName);
        if (File.Exists(childPath))
        {
            var i = 2;
            while (File.Exists(childPath))
            {
                childName = $"{baseName}-knife-{i}.3dm";
                childPath = Path.Combine(dir, childName);
                i++;
            }
        }

        try
        {
            var opts = new FileWriteOptions { SuppressDialogBoxes = true };
            if (!parentDoc.Write3dmFile(childPath, opts))
                return KnifeResult.Fail("Could not write child sheet.");
        }
        catch (Exception ex)
        {
            return KnifeResult.Fail($"Could not write child sheet: {ex.Message}");
        }

        BranchRegistry.Register(
            session.ProjectId,
            knifeId,
            session.TimelineId,
            cutRecordId,
            session.LandedRecordLabel ?? "cut",
            suggested,
            creationMode: BranchRegistry.KindKnife,
            parentHeadAtFork: session.TimelineHead,
            kind: BranchRegistry.KindKnife);

        try
        {
            var anchor = new VaultAnchor
            {
                VaultId = session.ProjectId,
                OooEndpoint = client.BaseAddress.ToString().TrimEnd('/'),
                Protocol = VaultAnchor.DefaultProtocol,
                EngineProfileId = Environment.GetEnvironmentVariable("OOO_ENGINE_PROFILE_ID")
                    ?? VaultAnchor.DefaultEngineProfileId,
                EsiProjectUrl = session.EsiProjectUrl,
                HostPath = childPath,
                LastSyncedRecordId = cutRecordId,
                TimelineId = knifeId,
                KnifeFromHostPath = parentPath,
                KnifeFromRecordId = cutRecordId,
            };
            anchor.Save(childPath);
        }
        catch (Exception ex)
        {
            return KnifeResult.Fail($"Child anchor failed: {ex.Message}");
        }

        if (!TryLaunchRhino(childPath))
            return KnifeResult.Fail("Child sheet saved, but could not launch a new Rhino window. Open it manually.");

        // Parent canvas stays put (hard lock). Drop parent Seal cache so Zip rebuilds cleanly later.
        SealGeometryCache.InvalidateVault(session.ProjectId, parentDoc);

        RhinoApp.WriteLine(
            $"OOO Knife: \"{suggested}\" ({knifeId}) · child sheet: {childPath} · same vault {session.ProjectId}. "
            + "Soft link until Zip. Parent sheet stays on Working tip.");

        EsiPlatformClient.EmitFireAndForget("echo.knife", new System.Collections.Generic.Dictionary<string, object>
        {
            ["child_timeline_id"] = knifeId,
            ["cut_record_id"] = cutRecordId,
        });

        return KnifeResult.Success(childPath, knifeId);
    }

    private static bool TryEnsureParentSheetSaved(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        out string? error)
    {
        error = null;
        if (!string.IsNullOrWhiteSpace(doc.Path))
            return true;

        RhinoApp.WriteLine("OOO Knife: save this sheet first (child sheet lands beside it), then Knife continues.");

        var suggested = SuggestParentSheetFileName(doc, session);
        var dlg = new SaveFileDialog
        {
            Title = "OOO Knife: save this sheet",
            FileName = suggested,
            Filters = { new FileFilter("Rhino model (*.3dm)", ".3dm") },
        };
        try
        {
            var docs = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
            if (!string.IsNullOrWhiteSpace(docs) && Directory.Exists(docs))
                dlg.Directory = new Uri(docs);
        }
        catch
        {
            // Default directory is best-effort.
        }

        if (dlg.ShowDialog(RhinoEtoApp.MainWindow) != DialogResult.Ok)
        {
            error = "Knife cancelled - save the sheet to cut a child beside it.";
            return false;
        }

        var path = dlg.FileName?.Trim() ?? "";
        if (string.IsNullOrWhiteSpace(path))
        {
            error = "Knife cancelled - no save path.";
            return false;
        }

        if (!path.EndsWith(".3dm", StringComparison.OrdinalIgnoreCase))
            path += ".3dm";

        try
        {
            var opts = new FileWriteOptions
            {
                SuppressDialogBoxes = true,
                UpdateDocumentPath = true,
            };
            if (!doc.WriteFile(path, opts))
            {
                error = "Could not save the sheet.";
                return false;
            }
        }
        catch (Exception ex)
        {
            error = $"Could not save the sheet: {ex.Message}";
            return false;
        }

        if (string.IsNullOrWhiteSpace(doc.Path))
        {
            error = "Sheet save did not bind a path. Try File > Save As, then Knife.";
            return false;
        }

        SaveSyncService.OnDocumentSaved(doc, client, savedFileName: doc.Path);
        RhinoApp.WriteLine($"OOO Knife: sheet saved → {doc.Path}. Cutting…");
        return true;
    }

    private static string SuggestParentSheetFileName(RhinoDoc doc, DocumentSession session)
    {
        var title = ConnectService.VaultTitleFromDocument(doc)?.Trim();
        if (string.IsNullOrWhiteSpace(title)
            || string.Equals(title, "Untitled", StringComparison.OrdinalIgnoreCase))
            title = null;

        if (string.IsNullOrWhiteSpace(title) && !string.IsNullOrWhiteSpace(doc.Name))
        {
            var name = Path.GetFileNameWithoutExtension(doc.Name.Trim());
            if (!string.IsNullOrWhiteSpace(name)
                && !string.Equals(name, "Untitled", StringComparison.OrdinalIgnoreCase))
                title = name;
        }

        if (string.IsNullOrWhiteSpace(title) && !string.IsNullOrEmpty(session.ProjectId))
        {
            var id = session.ProjectId!;
            title = id.Length > 8 ? $"vault-{id.Substring(0, 8)}" : $"vault-{id}";
        }

        title ??= "ooo-sheet";
        var clean = BranchNaming.Sanitize(title) ?? "ooo-sheet";
        foreach (var c in Path.GetInvalidFileNameChars())
            clean = clean.Replace(c, '-');
        clean = clean.Replace(' ', '-').Trim('-');
        if (string.IsNullOrWhiteSpace(clean))
            clean = "ooo-sheet";
        return $"{clean}.3dm";
    }

    private static bool TryLaunchRhino(string childPath)
    {
        try
        {
            var dir = RhinoApp.GetExecutableDirectory();
            var exe = Path.Combine(dir.FullName, "Rhino.exe");
            if (!File.Exists(exe))
                exe = Path.Combine(dir.FullName, "Rhino8.exe");
            if (!File.Exists(exe))
                return false;

            Process.Start(new ProcessStartInfo
            {
                FileName = exe,
                Arguments = $"\"{childPath}\"",
                UseShellExecute = true,
            });
            return true;
        }
        catch
        {
            return false;
        }
    }
}
