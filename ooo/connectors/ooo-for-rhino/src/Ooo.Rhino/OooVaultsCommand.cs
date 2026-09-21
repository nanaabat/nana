using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using Ooo.Client;
using Rhino;
using Rhino.Commands;
using Rhino.Input;
using Rhino.UI;

namespace Ooo.Rhino;

/// <summary>
/// List Esi-linked vaults and open one into the current document. For crash / unsaved recovery
/// on this machine, use <see cref="OooRecoverCommand"/> instead.
/// </summary>
[Guid("A7C3E91F-2B4D-4F68-9E1A-0C5D8B7A6F42")]
public class OooVaultsCommand : Command
{
    public override string EnglishName => "Vaults";

    private sealed class Row
    {
        public string VaultId { get; init; } = "";
        public string Title { get; init; } = "";
        public string? EsiProjectUrl { get; init; }
        public string Label { get; init; } = "";
    }

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        if (!EsiPlatformClient.IsConfigured)
        {
            OooLog.Line(
                "OOO: Esi not configured. Open Esi -> /dood, install Dood, then try OooVaults again.");
            return Result.Failure;
        }

        EsiPlatformClient.ConnectGateResult gate;
        try
        {
            gate = EsiPlatformClient.EnsureConnectAllowedAsync().GetAwaiter().GetResult();
        }
        catch (Exception ex)
        {
            OooLog.Line($"OOO: could not load Esi vaults - {ex.Message}");
            return Result.Failure;
        }

        if (!gate.Ok)
        {
            OooLog.Line($"OOO: {gate.Message}");
            return Result.Failure;
        }

        var linked = gate.Session?.LinkedVaults;
        if (linked is not { Length: > 0 })
        {
            OooLog.Line("OOO: no Esi-linked vaults yet. Connect (dc) on a file to create one.");
            return Result.Nothing;
        }

        var rows = new List<Row>(linked.Length);
        foreach (var v in linked)
        {
            if (string.IsNullOrWhiteSpace(v.VaultId)) continue;
            var title = string.IsNullOrWhiteSpace(v.Title) ? "Untitled vault" : v.Title.Trim();
            rows.Add(new Row
            {
                VaultId = v.VaultId,
                Title = title,
                EsiProjectUrl = string.IsNullOrWhiteSpace(v.EsiProjectUrl) ? null : v.EsiProjectUrl.Trim(),
                Label = title,
            });
        }

        if (rows.Count == 0)
        {
            OooLog.Line("OOO: no Esi-linked vaults yet. Connect (dc) on a file to create one.");
            return Result.Nothing;
        }

        OooLog.Line("OOO Esi vaults:");
        for (var i = 0; i < rows.Count; i++)
            OooLog.Line($"  [{i + 1}] {rows[i].Label}");

        var index = 1;
        var pick = RhinoGet.GetInteger(
            "Pick a vault to open in this document", false, ref index, 1, rows.Count);
        if (pick != Result.Success) return pick;

        var chosen = rows[index - 1];
        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        var nearPath = !string.IsNullOrWhiteSpace(doc.Path)
            ? doc.Path
            : session.ConnectedDocumentPath;

        var sheetChoice = VaultAreaService.PromptSheetForVaultPick(
            chosen.VaultId, nearPath, out var existingSheetPath);
        if (sheetChoice == VaultAreaService.VaultSheetChoice.Cancel)
        {
            OooLog.Line("OOO: vault open cancelled.");
            return Result.Cancel;
        }

        if (sheetChoice == VaultAreaService.VaultSheetChoice.ExistingSheet)
        {
            if (string.IsNullOrWhiteSpace(existingSheetPath)
                || !VaultAreaService.TryLaunchRhinoForSheet(existingSheetPath!))
            {
                OooLog.Line("OOO: could not open existing sheet in a new Rhino.");
                return Result.Failure;
            }

            OooLog.Line(
                $"OOO: opened sheet {Path.GetFileName(existingSheetPath)} in a new Rhino for vault "
                + $"\"{chosen.Title}\". This canvas unchanged.");
            return Result.Success;
        }

        OooLog.Line(
            $"OOO: opening vault \"{chosen.Title}\" ({BranchService.ShortVaultId(chosen.VaultId)}) "
            + "on this sheet…");

        var connect = ConnectService.Connect(
            doc,
            projectIdOverride: chosen.VaultId,
            quiet: false,
            explicitVaultPick: true,
            bindAsNewSheet: true);
        if (connect != Result.Success)
        {
            OooLog.Line("OOO: could not open that vault in this document.");
            return connect;
        }

        HistoryPanelHost.RefreshAll();
        OooLog.Line(
            $"OOO: vault \"{chosen.Title}\" is open on this sheet (new). Save the .3dm to keep the binding.");

        if (!string.IsNullOrWhiteSpace(chosen.EsiProjectUrl) && mode == RunMode.Interactive)
        {
            var answer = Dialogs.ShowMessage(
                $"Open \"{chosen.Title}\" on Esi in your browser?\n\n{chosen.EsiProjectUrl}",
                "OOO vaults",
                ShowMessageButton.YesNo,
                ShowMessageIcon.Question);
            if (answer == ShowMessageResult.Yes)
                TryOpenBrowser(chosen.EsiProjectUrl!);
            else
                OooLog.Line($"OOO: Esi page → {chosen.EsiProjectUrl}");
        }
        else if (!string.IsNullOrWhiteSpace(chosen.EsiProjectUrl))
        {
            OooLog.Line($"OOO: Esi page → {chosen.EsiProjectUrl}");
        }

        return Result.Success;
    }

    private static void TryOpenBrowser(string url)
    {
        try
        {
            Process.Start(new ProcessStartInfo
            {
                FileName = url,
                UseShellExecute = true,
            });
            OooLog.Line($"OOO: opened {url}");
        }
        catch (Exception ex)
        {
            OooLog.Line($"OOO: could not open browser - {ex.Message}");
            OooLog.Line($"OOO: Esi page → {url}");
        }
    }
}

[Guid("A7C3E91F-2B4D-4F68-9E1A-0C5D8B7A6F43")]
[CommandStyle(Style.Hidden)]
public class OooVaultsLegacyCommand : OooVaultsCommand
{
    public override string EnglishName => "OooVaults";
}
