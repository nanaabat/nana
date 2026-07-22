using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using Eto.Forms;
using Ooo.Client;
using Rhino;
using Rhino.Commands;
using Rhino.Input;
using Rhino.Input.Custom;
using RhinoEtoApp = Rhino.UI.RhinoEtoApp;

namespace Ooo.Rhino;

/// <summary>History Vault area: rename display title, create vault, link local folder.</summary>
internal static class VaultAreaService
{
    /// <summary>After picking a vault: bind this canvas as a new sheet, or open an existing .3dm.</summary>
    public enum VaultSheetChoice
    {
        Cancel,
        /// <summary>Bind the open canvas to the vault (new / current sheet).</summary>
        ThisSheet,
        /// <summary>Open an existing local sheet in a new Rhino (geometry hard lock).</summary>
        ExistingSheet,
    }

    public static string? PromptTitle(string prompt, string? defaultTitle)
    {
        var gs = new GetString();
        gs.SetCommandPrompt(prompt);
        if (!string.IsNullOrWhiteSpace(defaultTitle))
            gs.SetDefaultString(defaultTitle);
        gs.AcceptNothing(false);
        var rc = gs.Get();
        if (rc != GetResult.String) return null;
        var title = gs.StringResult()?.Trim();
        return string.IsNullOrWhiteSpace(title) ? null : title;
    }

    public static string? PickFolder(string title)
    {
        try
        {
            using var dlg = new SelectFolderDialog { Title = title };
            return dlg.ShowDialog(RhinoEtoApp.MainWindow) == DialogResult.Ok
                ? dlg.Directory
                : null;
        }
        catch
        {
            return null;
        }
    }

    public static string? PickExistingSheetFile(string title)
    {
        try
        {
            using var dlg = new OpenFileDialog
            {
                Title = title,
                MultiSelect = false,
                CheckFileExists = true,
                Filters = { new FileFilter("Rhino models", ".3dm") },
            };
            return dlg.ShowDialog(RhinoEtoApp.MainWindow) == DialogResult.Ok
                ? dlg.FileName
                : null;
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Command-line choice after Vault dropdown / OooVaults: NewSheet vs ExistingSheet.
    /// ExistingSheet sets <paramref name="existingSheetPath"/> to a local .3dm.
    /// </summary>
    public static VaultSheetChoice PromptSheetForVaultPick(
        string vaultId,
        string? nearDocumentPath,
        out string? existingSheetPath)
    {
        existingSheetPath = null;
        var shortId = BranchService.ShortVaultId(vaultId);
        var go = new GetOption();
        go.AcceptNothing(false);
        var optNew = go.AddOption("NewSheet");
        var optExisting = go.AddOption("ExistingSheet");
        go.SetCommandPrompt(
            $"OOO vault {shortId}: NewSheet (bind this canvas) | ExistingSheet (open .3dm in new Rhino) | Esc=cancel");

        while (true)
        {
            var result = go.Get();
            if (result == GetResult.Cancel)
                return VaultSheetChoice.Cancel;
            if (result != GetResult.Option)
                continue;

            var idx = go.Option().Index;
            if (idx == optNew)
                return VaultSheetChoice.ThisSheet;
            if (idx == optExisting)
                break;
        }

        var sheets = ListSheetsForVault(vaultId, nearDocumentPath);
        if (sheets.Count > 0)
        {
            RhinoApp.WriteLine($"OOO sheets for vault {shortId}:");
            for (var i = 0; i < sheets.Count; i++)
                RhinoApp.WriteLine($"  [{i + 1}] {sheets[i].Label}");
            RhinoApp.WriteLine($"  [{sheets.Count + 1}] Browse…");

            var index = 1;
            var pick = RhinoGet.GetInteger(
                "Pick an existing sheet (or Browse)", false, ref index, 1, sheets.Count + 1);
            if (pick != Result.Success)
                return VaultSheetChoice.Cancel;

            if (index == sheets.Count + 1)
            {
                existingSheetPath = PickExistingSheetFile($"Open existing sheet for vault {shortId}");
            }
            else
            {
                existingSheetPath = sheets[index - 1].Path;
            }
        }
        else
        {
            RhinoApp.WriteLine(
                $"OOO: no local sheets found near this file for vault {shortId}. Browse for a .3dm.");
            existingSheetPath = PickExistingSheetFile($"Open existing sheet for vault {shortId}");
        }

        if (string.IsNullOrWhiteSpace(existingSheetPath) || !File.Exists(existingSheetPath))
        {
            RhinoApp.WriteLine("OOO: existing sheet cancelled.");
            return VaultSheetChoice.Cancel;
        }

        try
        {
            existingSheetPath = Path.GetFullPath(existingSheetPath);
        }
        catch
        {
            return VaultSheetChoice.Cancel;
        }

        if (VaultAnchor.TryLoad(existingSheetPath, out var anchor)
            && !string.IsNullOrWhiteSpace(anchor.VaultId)
            && !string.Equals(anchor.VaultId, vaultId, StringComparison.Ordinal))
        {
            RhinoApp.WriteLine(
                $"OOO: that .3dm is bound to vault {BranchService.ShortVaultId(anchor.VaultId)}, "
                + $"not {shortId}. Open cancelled.");
            existingSheetPath = null;
            return VaultSheetChoice.Cancel;
        }

        return VaultSheetChoice.ExistingSheet;
    }

    /// <summary>Local .3dm sheets for a vault near the open path (and connected path).</summary>
    public static IReadOnlyList<VaultAnchor.LocalSheet> ListSheetsForVault(
        string? vaultId, string? nearDocumentPath, string? alsoNearPath = null)
    {
        var map = new Dictionary<string, VaultAnchor.LocalSheet>(StringComparer.OrdinalIgnoreCase);
        void Merge(string? near)
        {
            if (string.IsNullOrWhiteSpace(near)) return;
            foreach (var s in VaultAnchor.FindLocalSheets(near, vaultId))
            {
                if (!string.IsNullOrWhiteSpace(s.Path))
                    map[s.Path] = s;
            }
        }

        Merge(nearDocumentPath);
        Merge(alsoNearPath);
        var list = new List<VaultAnchor.LocalSheet>(map.Values);
        list.Sort((a, b) => string.Compare(a.Label, b.Label, StringComparison.OrdinalIgnoreCase));
        return list;
    }

    /// <summary>Open a sheet .3dm in a new Rhino process (geometry hard lock on this canvas).</summary>
    public static bool TryLaunchRhinoForSheet(string sheetPath)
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
                Arguments = $"\"{sheetPath}\"",
                UseShellExecute = true,
            });
            return true;
        }
        catch
        {
            return false;
        }
    }

    /// <summary>Create Core+Esi vault and bind this sheet (sheet-only until first Save / Link folder).</summary>
    public static Result CreateNewVault(RhinoDoc doc, DocumentSession session)
    {
        var plugin = OooRhinoPlugin.Instance;
        if (plugin?.Client is null)
        {
            RhinoApp.WriteLine("OOO: not connected - run OooConnect / Echo Setup first.");
            return Result.Failure;
        }

        var title = PromptTitle("New vault name", ConnectService.VaultTitleFromDocument(doc));
        if (string.IsNullOrWhiteSpace(title))
        {
            RhinoApp.WriteLine("OOO: new vault cancelled.");
            return Result.Cancel;
        }

        string projectId;
        try
        {
            projectId = plugin.Client.CreateProjectAsync(title).GetAwaiter().GetResult().ProjectId;
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO: create vault failed: {ex.Message}");
            return Result.Failure;
        }

        var result = ConnectService.Connect(
            doc,
            projectIdOverride: projectId,
            projectNameForCreate: title,
            quiet: false,
            explicitVaultPick: true);
        if (result != Result.Success)
            return result;

        session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        session.VaultDisplayTitle = title;
        if (EsiPlatformClient.IsConfigured)
            EsiPlatformClient.SyncVaultTitleFireAndForget(projectId, title);

        RhinoApp.WriteLine(
            $"OOO: new vault {BranchService.ShortVaultId(projectId)} on this sheet (geometry unchanged). "
            + "Sheet-only until you Save or Link folder.");
        return Result.Success;
    }

    public static Result RenameVault(RhinoDoc doc, DocumentSession session)
    {
        if (string.IsNullOrWhiteSpace(session.ProjectId))
        {
            RhinoApp.WriteLine("OOO: connect a vault first.");
            return Result.Failure;
        }

        var current = session.VaultDisplayTitle
            ?? (VaultHome.TryLoadNearDocument(doc.Path, out var home) ? home.Label : null)
            ?? ConnectService.VaultTitleFromDocument(doc);
        var title = PromptTitle("Rename vault (display title)", current);
        if (string.IsNullOrWhiteSpace(title))
        {
            RhinoApp.WriteLine("OOO: rename cancelled.");
            return Result.Cancel;
        }

        if (!EsiPlatformClient.IsConfigured)
        {
            session.VaultDisplayTitle = title;
            TryWriteHomeLabel(doc, session, title);
            RhinoApp.WriteLine($"OOO: vault title set locally to \"{title}\" (Esi not configured).");
            return Result.Success;
        }

        var (ok, error) = EsiPlatformClient.RenameVaultTitleAsync(session.ProjectId!, title)
            .GetAwaiter().GetResult();
        if (!ok)
        {
            RhinoApp.WriteLine($"OOO: rename failed: {error}");
            return Result.Failure;
        }

        session.VaultDisplayTitle = title;
        TryWriteHomeLabel(doc, session, title);
        RhinoApp.WriteLine(
            $"OOO: vault renamed to \"{title}\" (display only; sheet files unchanged).");
        return Result.Success;
    }

    /// <summary>Link a local folder as vault home. Rebind sheets on open/save only.</summary>
    public static Result LinkFolder(RhinoDoc doc, DocumentSession session)
    {
        if (string.IsNullOrWhiteSpace(session.ProjectId))
        {
            RhinoApp.WriteLine("OOO: connect or create a vault first.");
            return Result.Failure;
        }

        var plugin = OooRhinoPlugin.Instance;
        if (plugin?.Client is null)
            return Result.Failure;

        var folder = PickFolder("Link vault home folder");
        if (string.IsNullOrWhiteSpace(folder))
        {
            RhinoApp.WriteLine("OOO: link folder cancelled.");
            return Result.Cancel;
        }

        try
        {
            Directory.CreateDirectory(folder);
            var home = new VaultHome
            {
                VaultId = session.ProjectId!,
                OooEndpoint = plugin.Client.BaseAddress.ToString().TrimEnd('/'),
                EsiProjectUrl = session.EsiProjectUrl
                    ?? EsiPlatformClient.ResolveEsiProjectUrl(session.ProjectId),
                Label = session.VaultDisplayTitle,
            };
            home.SaveToFolder(folder);
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO: could not write vault home: {ex.Message}");
            return Result.Failure;
        }

        // Open/save rebind: if this sheet already lives under the home, stamp per-file now.
        if (!string.IsNullOrWhiteSpace(doc.Path)
            && VaultHome.DocumentIsUnderFolder(doc.Path, folder))
        {
            SaveSyncService.PersistAnchor(
                doc, session, plugin.Client,
                session.SyncedRecordId ?? session.TimelineHead ?? "");
            RhinoApp.WriteLine(
                $"OOO: linked folder → {folder}. This sheet bound to vault "
                + $"{BranchService.ShortVaultId(session.ProjectId)}.");
        }
        else
        {
            RhinoApp.WriteLine(
                $"OOO: linked folder → {folder}. "
                + "Save or open .3dm files inside it to bind sheets (sheet name = filename).");
        }

        return Result.Success;
    }

    private static void TryWriteHomeLabel(RhinoDoc doc, DocumentSession session, string title)
    {
        if (string.IsNullOrWhiteSpace(doc.Path) || string.IsNullOrWhiteSpace(session.ProjectId))
            return;
        if (!VaultHome.TryLoadNearDocument(doc.Path, out var home))
            return;
        if (!string.Equals(home.VaultId, session.ProjectId, StringComparison.Ordinal))
            return;
        home.Label = title;
        try
        {
            var dir = Path.GetDirectoryName(doc.Path);
            if (!string.IsNullOrEmpty(dir))
                home.SaveToFolder(dir);
        }
        catch
        {
            // best-effort
        }
    }
}
