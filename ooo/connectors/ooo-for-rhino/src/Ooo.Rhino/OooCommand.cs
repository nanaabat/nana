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
/// Create a local vault folder + matching cloud vault (like a new project home).
/// Creates <c>Documents\Echo\&lt;VaultName&gt;</c> when the file sits on Desktop / Downloads / Documents root.
/// Writes <c>.tv/vault.json</c> so OooConnect joins this vault instead of creating another.
/// Hotkey: Ctrl+Alt+O.
/// </summary>
[Guid("A7C4E91B-2D3F-4A18-9B6E-5F8D0C1A2B3C")]
public class OooCommand : Command
{
    public override string EnglishName => "Ooo";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
        => VaultMakeService.Make(doc, mode);
}

/// <summary>Shared logic for <see cref="OooCommand"/> (local + cloud vault create).</summary>
internal static class VaultMakeService
{
    internal static Result Make(RhinoDoc doc, RunMode mode)
    {
        if (doc is null) return Result.Failure;

        string? currentDir = null;
        if (!string.IsNullOrWhiteSpace(doc.Path))
        {
            try { currentDir = Path.GetDirectoryName(Path.GetFullPath(doc.Path)); }
            catch { currentDir = null; }
        }

        // Already a vault checkout: only register this sheet.
        if (currentDir is not null && VaultHome.TryLoadFolder(currentDir, out var existingHome))
        {
            RhinoApp.WriteLine(
                "OOO: this folder already has a vault home "
                + $"({BranchService.ShortVaultId(existingHome.VaultId)}"
                + (string.IsNullOrWhiteSpace(existingHome.Label) ? "" : $" \"{existingHome.Label}\"")
                + "). Registering this sheet…");
            return ConnectService.Connect(
                doc,
                projectIdOverride: existingHome.VaultId,
                quiet: false);
        }

        // Vault name is independent of the sheet filename (sheet name comes from Save As / Connect).
        var name = "Vault";
        if (mode == RunMode.Interactive)
        {
            var gs = new GetString();
            gs.SetCommandPrompt("Vault name (local folder + cloud)");
            gs.SetDefaultString(name);
            var get = gs.Get();
            if (get == GetResult.Cancel) return Result.Cancel;
            if (get == GetResult.String)
            {
                var typed = gs.StringResult()?.Trim();
                if (!string.IsNullOrWhiteSpace(typed))
                    name = typed;
            }
        }

        name = LocalVaultLayout.SanitizeFolderName(name, fallback: "Vault");

        string targetFolder;
        if (currentDir is not null && !LocalVaultLayout.IsLooseUserFolder(currentDir))
        {
            targetFolder = currentDir;
            RhinoApp.WriteLine($"OOO: using this folder as the vault home → {targetFolder}");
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

            targetFolder = AllocateVaultFolder(root, name);
            try
            {
                Directory.CreateDirectory(targetFolder);
            }
            catch (Exception ex)
            {
                RhinoApp.WriteLine($"OOO: could not create folder ({ex.Message}).");
                return Result.Failure;
            }
        }

        // Create cloud vault + write local home before Connect, so Connect never mints a second vault.
        var prepared = TryCreateCloudAndLocalHome(targetFolder, name, out var projectId, out var endpoint);
        if (!prepared)
            return Result.Failure;

        RhinoApp.WriteLine(
            $"OOO: local and cloud vault created → {targetFolder}");
        RhinoApp.WriteLine(
            $"OOO: vault {BranchService.ShortVaultId(projectId)} ({name})");

        // Remember this vault for OooConnect on this sheet (even before Save As).
        PendingVaultCheckout.Set(
            projectId,
            targetFolder,
            name,
            endpoint,
            doc.RuntimeSerialNumber);

        if (string.IsNullOrWhiteSpace(doc.Path)
            || !VaultHome.DocumentIsUnderFolder(doc.Path, targetFolder))
        {
            var sheetFile = string.IsNullOrWhiteSpace(doc.Path)
                ? "Untitled.3dm"
                : Path.GetFileName(doc.Path);
            var suggestedFile = Path.Combine(targetFolder, sheetFile);
            RhinoApp.WriteLine(
                "OOO: Save As into the vault folder, then OooConnect (Ctrl+Alt+C):");
            RhinoApp.WriteLine($"     {suggestedFile}");
            RhinoApp.WriteLine(
                $"OOO: OooConnect will join \"{name}\" (will not create another vault).");
            // Surface Microhome (etc.) in the History vault list before Connect.
            try { HistoryPanelHost.RefreshAll(); }
            catch { /* panel may be closed */ }
            return Result.Success;
        }

        RhinoApp.WriteLine("OOO: registering this sheet…");
        return ConnectService.Connect(
            doc,
            projectIdOverride: projectId,
            projectNameForCreate: name,
            quiet: false);
    }

    /// <summary>
    /// Pick <c>root\name</c>, or <c>name-2</c>… when that folder already owns another vault.
    /// Reuses an empty / unbound folder of the same name.
    /// </summary>
    private static string AllocateVaultFolder(string root, string name)
    {
        var candidate = Path.Combine(root, name);
        if (!Directory.Exists(candidate))
            return candidate;
        if (!VaultHome.TryLoadFolder(candidate, out _))
            return candidate;

        for (var i = 2; i < 1000; i++)
        {
            var next = Path.Combine(root, $"{name}-{i}");
            if (!Directory.Exists(next))
                return next;
            if (!VaultHome.TryLoadFolder(next, out _))
                return next;
        }

        return Path.Combine(root, name + "-" + Guid.NewGuid().ToString("N").Substring(0, 8));
    }

    private static bool TryCreateCloudAndLocalHome(
        string targetFolder,
        string vaultName,
        out string projectId,
        out string endpoint)
    {
        projectId = "";
        endpoint = "";

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            RhinoApp.WriteLine("OOO client not initialized. Run Echo Setup from Esi → /echo.");
            return false;
        }

        var oooApi = Environment.GetEnvironmentVariable("OOO_API");
        var localDevBypass = CoreEndpointPolicy.AllowsLocalDevBypass(
            oooApi,
            EsiPlatformClient.IsConfigured);
        var useHostedEsi = EsiPlatformClient.IsConfigured && !localDevBypass;

        if (!useHostedEsi && !localDevBypass)
        {
            RhinoApp.WriteLine(
                "OOO: Sign in at Esi → Get OOO → Set up this PC (installs plugin + authorizes).");
            return false;
        }

        if (useHostedEsi)
        {
            var gate = EsiPlatformClient.EnsureConnectAllowedAsync().GetAwaiter().GetResult();
            if (!gate.Ok)
            {
                RhinoApp.WriteLine($"OOO: {gate.Message}");
                return false;
            }

            if (!string.IsNullOrWhiteSpace(gate.OooEndpoint)
                && !string.Equals(
                    plugin.Client.BaseAddress.ToString().TrimEnd('/'),
                    gate.OooEndpoint,
                    StringComparison.OrdinalIgnoreCase))
            {
                plugin.ResetClient(gate.OooEndpoint!);
            }

            plugin.Client.SetBearerToken(gate.CoreToken);
            AccessRecheckService.Start();
            VaultReachability.ClearVaultMissing();
            DocumentSession.ClearAccessPause();
        }

        RhinoApp.WriteLine($"OOO: checking Core ({plugin.Client.BaseAddress.ToString().TrimEnd('/')})...");
        var coreUp = plugin.Client.WakeAsync(TimeSpan.FromSeconds(45)).GetAwaiter().GetResult();
        if (!coreUp)
        {
            RhinoApp.WriteLine(
                "OOO: Core did not answer within 45s. "
                + "Check Echo cloud URL in Echo Setup, then retry Ooo.");
            return false;
        }

        try
        {
            var created = plugin.Client.CreateProjectAsync(vaultName).GetAwaiter().GetResult();
            projectId = created.ProjectId;
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO: create cloud vault failed ({ex.Message}).");
            return false;
        }

        if (string.IsNullOrWhiteSpace(projectId) || SandboxGuard.IsSandbox(projectId))
        {
            RhinoApp.WriteLine("OOO: create cloud vault returned an invalid id.");
            return false;
        }

        endpoint = plugin.Client.BaseAddress.ToString().TrimEnd('/');
        var esiUrl = EsiPlatformClient.ResolveEsiProjectUrl(projectId);
        try
        {
            VaultHome.EnsureForFolder(
                targetFolder,
                projectId,
                endpoint,
                esiProjectUrl: esiUrl,
                label: vaultName);
            GosBind.EnsureForFolder(
                targetFolder,
                projectId,
                oooEndpoint: endpoint,
                webOrigin: null);
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO: cloud vault created but local home write failed ({ex.Message}).");
            return false;
        }

        if (EsiPlatformClient.IsConfigured)
            EsiPlatformClient.SyncVaultTitleFireAndForget(projectId, vaultName);

        return true;
    }
}
