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
    /// ExistingSheet lists vault sheets, or LinkSheet / LinkFolder when none are known.
    /// Always stays on main (sheet ≠ branch). Sets <paramref name="existingSheetPath"/> when opening.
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
            $"OOO vault {shortId}: NewSheet (this canvas on main) | ExistingSheet (list or link .3dm) | Esc=cancel");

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
            RhinoApp.WriteLine($"OOO sheets on vault {shortId} (main Working):");
            for (var i = 0; i < sheets.Count; i++)
                RhinoApp.WriteLine($"  [{i + 1}] {sheets[i].Label}");
            RhinoApp.WriteLine($"  [{sheets.Count + 1}] LinkSheet (bind a .3dm to this vault, then open)");
            RhinoApp.WriteLine($"  [{sheets.Count + 2}] LinkFolder (vault home)");

            var index = 1;
            var pick = RhinoGet.GetInteger(
                "Pick a sheet, LinkSheet, or LinkFolder", false, ref index, 1, sheets.Count + 2);
            if (pick != Result.Success)
                return VaultSheetChoice.Cancel;

            if (index == sheets.Count + 2)
                return PromptLinkFolderForVault(vaultId);

            if (index == sheets.Count + 1)
                return PromptLinkSheetFile(vaultId, out existingSheetPath);

            existingSheetPath = sheets[index - 1].Path;
            return FinishExistingOpen(vaultId, existingSheetPath, linkIfUnbound: false, out existingSheetPath);
        }

        RhinoApp.WriteLine(
            $"OOO: no local sheets known for vault {shortId} yet. "
            + "LinkSheet binds a .3dm to this vault on main, or LinkFolder sets a vault home.");
        var linkGo = new GetOption();
        linkGo.AcceptNothing(false);
        var optLinkSheet = linkGo.AddOption("LinkSheet");
        var optLinkFolder = linkGo.AddOption("LinkFolder");
        linkGo.SetCommandPrompt(
            $"OOO vault {shortId}: LinkSheet (.3dm → vault on main) | LinkFolder | Esc=cancel");
        while (true)
        {
            var lr = linkGo.Get();
            if (lr == GetResult.Cancel)
                return VaultSheetChoice.Cancel;
            if (lr != GetResult.Option)
                continue;
            var li = linkGo.Option().Index;
            if (li == optLinkFolder)
                return PromptLinkFolderForVault(vaultId);
            if (li == optLinkSheet)
                return PromptLinkSheetFile(vaultId, out existingSheetPath);
        }
    }

    private static VaultSheetChoice PromptLinkFolderForVault(string vaultId)
    {
        var doc = RhinoDoc.ActiveDoc;
        if (doc is null)
        {
            RhinoApp.WriteLine("OOO: no active document for LinkFolder.");
            return VaultSheetChoice.Cancel;
        }

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        var priorVault = session.ProjectId;
        // Temporarily aim session at target vault so LinkFolder writes the right home.
        if (!string.Equals(priorVault, vaultId, StringComparison.Ordinal))
        {
            var connect = ConnectService.Connect(
                doc,
                projectIdOverride: vaultId,
                quiet: true,
                explicitVaultPick: true,
                bindAsNewSheet: true);
            if (connect != Result.Success)
            {
                RhinoApp.WriteLine("OOO: could not bind vault for LinkFolder.");
                return VaultSheetChoice.Cancel;
            }

            session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        }

        var rc = LinkFolder(doc, session);
        if (rc == Result.Success)
        {
            RhinoApp.WriteLine(
                $"OOO: vault home linked for {BranchService.ShortVaultId(vaultId)} on main. "
                + "Open or save .3dm files inside it to bind sheets.");
        }

        return VaultSheetChoice.Cancel; // folder link only; no sheet open
    }

    private static VaultSheetChoice PromptLinkSheetFile(string vaultId, out string? existingSheetPath)
    {
        existingSheetPath = null;
        var shortId = BranchService.ShortVaultId(vaultId);
        var path = PickExistingSheetFile($"Link .3dm sheet to vault {shortId}");
        if (string.IsNullOrWhiteSpace(path) || !File.Exists(path))
        {
            RhinoApp.WriteLine("OOO: LinkSheet cancelled.");
            return VaultSheetChoice.Cancel;
        }

        return FinishExistingOpen(vaultId, path, linkIfUnbound: true, out existingSheetPath);
    }

    private static VaultSheetChoice FinishExistingOpen(
        string vaultId,
        string? path,
        bool linkIfUnbound,
        out string? existingSheetPath)
    {
        existingSheetPath = null;
        if (string.IsNullOrWhiteSpace(path) || !File.Exists(path))
            return VaultSheetChoice.Cancel;

        try
        {
            path = Path.GetFullPath(path);
        }
        catch
        {
            return VaultSheetChoice.Cancel;
        }

        var shortId = BranchService.ShortVaultId(vaultId);
        var hasAnchor = VaultAnchor.TryLoad(path, out var anchor);
        var boundElsewhere = hasAnchor
            && !string.IsNullOrWhiteSpace(anchor.VaultId)
            && !string.Equals(anchor.VaultId, vaultId, StringComparison.Ordinal);
        var unbound = !hasAnchor || string.IsNullOrWhiteSpace(anchor.VaultId);

        if (boundElsewhere && !linkIfUnbound)
        {
            RhinoApp.WriteLine(
                $"OOO: {Path.GetFileName(path)} is bound to vault "
                + $"{BranchService.ShortVaultId(anchor.VaultId)}, not {shortId}. "
                + "Use LinkSheet to rebind it to this vault on main.");
            return VaultSheetChoice.Cancel;
        }

        if (boundElsewhere || (unbound && linkIfUnbound) || unbound)
        {
            if (boundElsewhere)
            {
                var go = new GetOption();
                go.AcceptNothing(false);
                var optRebind = go.AddOption("Rebind");
                go.SetCommandPrompt(
                    $"OOO: rebind {Path.GetFileName(path)} to vault {shortId} on main? Rebind | Esc=cancel");
                while (true)
                {
                    var r = go.Get();
                    if (r == GetResult.Cancel)
                        return VaultSheetChoice.Cancel;
                    if (r != GetResult.Option)
                        continue;
                    if (go.Option().Index == optRebind)
                        break;
                }
            }

            if (!TryLinkSheetFileToVault(path, vaultId, out var linkErr))
            {
                RhinoApp.WriteLine($"OOO: could not link sheet: {linkErr}");
                return VaultSheetChoice.Cancel;
            }

            RhinoApp.WriteLine(
                $"OOO: linked {Path.GetFileName(path)} → vault {shortId} on main.");
        }

        existingSheetPath = path;
        return VaultSheetChoice.ExistingSheet;
    }

    /// <summary>
    /// Write per-file vault anchor for a .3dm under this vault on <c>tl_main</c> (never a branch).
    /// </summary>
    public static bool TryLinkSheetFileToVault(string sheetPath, string vaultId, out string? error)
    {
        error = null;
        if (string.IsNullOrWhiteSpace(sheetPath) || !File.Exists(sheetPath))
        {
            error = "file missing";
            return false;
        }

        if (string.IsNullOrWhiteSpace(vaultId))
        {
            error = "no vault id";
            return false;
        }

        var plugin = OooRhinoPlugin.Instance;
        if (plugin?.Client is null)
        {
            error = "OOO client not ready";
            return false;
        }

        try
        {
            var full = Path.GetFullPath(sheetPath);
            VaultAnchor.TryLoad(full, out var existing);
            var anchor = existing ?? new VaultAnchor();
            var switchingVault = !string.IsNullOrWhiteSpace(anchor.VaultId)
                && !string.Equals(anchor.VaultId, vaultId, StringComparison.Ordinal);

            anchor.VaultId = vaultId;
            anchor.OooEndpoint = plugin.Client.BaseAddress.ToString().TrimEnd('/');
            anchor.Protocol = VaultAnchor.DefaultProtocol;
            anchor.EngineProfileId = Environment.GetEnvironmentVariable("OOO_ENGINE_PROFILE_ID")
                ?? VaultAnchor.DefaultEngineProfileId;
            anchor.EsiProjectUrl = EsiPlatformClient.ResolveEsiProjectUrl(vaultId)
                ?? Environment.GetEnvironmentVariable("ESI_PROJECT_URL");
            anchor.HostPath = full;
            // Sheet link is always main Working (sheet ≠ branch / explore / knife).
            anchor.TimelineId = TimelineFamily.RootTimelineId;
            if (switchingVault)
            {
                anchor.KnifeFromHostPath = null;
                anchor.KnifeFromRecordId = null;
            }

            anchor.Save(full);
            return true;
        }
        catch (Exception ex)
        {
            error = ex.Message;
            return false;
        }
    }

    /// <summary>
    /// Local .3dm sheets for a vault: near open path, vault home folder, and SealStore paths.
    /// </summary>
    public static IReadOnlyList<VaultAnchor.LocalSheet> ListSheetsForVault(
        string? vaultId, string? nearDocumentPath, string? alsoNearPath = null)
    {
        var map = new Dictionary<string, VaultAnchor.LocalSheet>(StringComparer.OrdinalIgnoreCase);
        void TryAdd(string? path, string? sheetVaultId)
        {
            if (string.IsNullOrWhiteSpace(path) || !File.Exists(path)) return;
            string full;
            try { full = Path.GetFullPath(path); }
            catch { return; }
            if (!string.IsNullOrWhiteSpace(vaultId)
                && !string.IsNullOrWhiteSpace(sheetVaultId)
                && !string.Equals(sheetVaultId, vaultId, StringComparison.Ordinal))
                return;
            map[full] = new VaultAnchor.LocalSheet
            {
                Path = full,
                Label = Path.GetFileName(full),
                VaultId = sheetVaultId?.Trim() ?? vaultId?.Trim() ?? "",
            };
        }

        void MergeNear(string? near)
        {
            if (string.IsNullOrWhiteSpace(near)) return;
            foreach (var s in VaultAnchor.FindLocalSheets(near, vaultId))
            {
                if (!string.IsNullOrWhiteSpace(s.Path))
                    map[s.Path] = s;
            }

            if (VaultHome.TryLoadNearDocument(near, out var home)
                && (string.IsNullOrWhiteSpace(vaultId)
                    || string.Equals(home.VaultId, vaultId, StringComparison.Ordinal)))
            {
                var homeDir = Path.GetDirectoryName(near);
                if (!string.IsNullOrEmpty(homeDir) && Directory.Exists(homeDir))
                {
                    try
                    {
                        foreach (var threeDm in Directory.EnumerateFiles(homeDir, "*.3dm"))
                        {
                            if (VaultAnchor.TryLoad(threeDm, out var a))
                                TryAdd(threeDm, a.VaultId);
                            else if (!string.IsNullOrWhiteSpace(vaultId)
                                     && string.Equals(home.VaultId, vaultId, StringComparison.Ordinal))
                                TryAdd(threeDm, vaultId);
                        }
                    }
                    catch
                    {
                        // best-effort
                    }
                }
            }
        }

        MergeNear(nearDocumentPath);
        MergeNear(alsoNearPath);

        if (!string.IsNullOrWhiteSpace(vaultId))
        {
            foreach (var seal in SealStore.ForProject(vaultId!))
            {
                if (string.IsNullOrWhiteSpace(seal.SheetPath)) continue;
                TryAdd(seal.SheetPath, vaultId);
                // Also discover sibling .3dm sheets beside sealed paths.
                MergeNear(seal.SheetPath);
            }
        }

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
