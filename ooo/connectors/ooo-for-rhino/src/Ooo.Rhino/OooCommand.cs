using System;
using System.IO;
using System.Runtime.InteropServices;
using Ooo.Client;
using Rhino;
using Rhino.Commands;
using Rhino.Input;
using Rhino.Input.Custom;

namespace Ooo.Rhino;

/// <summary>
/// Create a local vault checkout (project folder) like <c>git init</c> + remote.
/// Writes nothing until Connect; creates <c>Documents\Echo\&lt;Name&gt;</c> when the file
/// sits on Desktop / Downloads / Documents root. Then runs <see cref="OooConnectCommand"/>.
/// Hotkey: Ctrl+Alt+O.
/// </summary>
[Guid("A7C4E91B-2D3F-4A18-9B6E-5F8D0C1A2B3C")]
public class OooCommand : Command
{
    public override string EnglishName => "Ooo";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
        => VaultMakeService.Make(doc, mode);
}

/// <summary>Shared logic for <see cref="OooCommand"/> (new local vault folder).</summary>
internal static class VaultMakeService
{
    internal static Result Make(RhinoDoc doc, RunMode mode)
    {
        if (doc is null) return Result.Failure;

        var defaultName = SuggestVaultName(doc);
        var name = defaultName;
        if (mode == RunMode.Interactive)
        {
            var gs = new GetString();
            gs.SetCommandPrompt("Vault name (local folder + cloud project)");
            gs.SetDefaultString(defaultName);
            var get = gs.Get();
            if (get == GetResult.Cancel) return Result.Cancel;
            if (get == GetResult.String)
                name = gs.StringResult()?.Trim() ?? defaultName;
        }

        name = LocalVaultLayout.SanitizeFolderName(name, fallback: "Vault");

        string? currentDir = null;
        if (!string.IsNullOrWhiteSpace(doc.Path))
        {
            try { currentDir = Path.GetDirectoryName(Path.GetFullPath(doc.Path)); }
            catch { currentDir = null; }
        }

        string targetFolder;
        var alreadyHasHome = currentDir is not null
            && VaultHome.TryLoadFolder(currentDir, out _);

        if (alreadyHasHome)
        {
            RhinoApp.WriteLine(
                $"OOO: this folder already has a vault home (.tv or legacy .ooo). "
                + "Run OooConnect (Ctrl+Alt+C) to add this sheet.");
            return ConnectService.Connect(doc, quiet: false);
        }

        if (currentDir is not null && !LocalVaultLayout.IsLooseUserFolder(currentDir))
        {
            // git init here: named project folder without .tv yet
            targetFolder = currentDir;
            RhinoApp.WriteLine($"OOO: using this folder as the vault checkout → {targetFolder}");
        }
        else
        {
            var root = LocalVaultLayout.DefaultEchoVaultsRoot();
            try { Directory.CreateDirectory(root); }
            catch (Exception ex)
            {
                RhinoApp.WriteLine($"OOO: could not create Echo vaults root ({ex.Message}).");
                return Result.Failure;
            }

            targetFolder = Path.Combine(root, name);
            if (!Directory.Exists(targetFolder))
            {
                try
                {
                    Directory.CreateDirectory(targetFolder);
                    RhinoApp.WriteLine($"OOO: created local vault folder → {targetFolder}");
                }
                catch (Exception ex)
                {
                    RhinoApp.WriteLine($"OOO: could not create folder ({ex.Message}).");
                    return Result.Failure;
                }
            }
            else
            {
                RhinoApp.WriteLine($"OOO: using existing folder → {targetFolder}");
            }
        }

        // Document must live inside the checkout before Connect writes .tv / .gos.
        if (string.IsNullOrWhiteSpace(doc.Path)
            || !VaultHome.DocumentIsUnderFolder(doc.Path, targetFolder))
        {
            var suggestedFile = Path.Combine(
                targetFolder,
                string.IsNullOrWhiteSpace(doc.Path)
                    ? name + ".3dm"
                    : Path.GetFileName(doc.Path));
            RhinoApp.WriteLine(
                $"OOO: Save As into the vault folder, then OooConnect (Ctrl+Alt+C):");
            RhinoApp.WriteLine($"     {suggestedFile}");
            RhinoApp.WriteLine(
                "OOO: (Ooo creates the folder like a new repo; Connect registers this sheet.)");
            return Result.Success;
        }

        // Already in the right place: Connect writes .tv + .gos + cloud vault.
        RhinoApp.WriteLine(
            "OOO: folder ready. Connecting sheet to cloud vault…");
        return ConnectService.Connect(doc, quiet: false);
    }

    private static string SuggestVaultName(RhinoDoc doc)
    {
        if (!string.IsNullOrWhiteSpace(doc.Path))
        {
            var file = Path.GetFileNameWithoutExtension(doc.Path);
            if (!string.IsNullOrWhiteSpace(file))
                return LocalVaultLayout.SanitizeFolderName(file);
        }
        return "Vault";
    }
}
