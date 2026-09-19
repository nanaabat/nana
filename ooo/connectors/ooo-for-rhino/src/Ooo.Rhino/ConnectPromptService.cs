using System;
using System.Collections.Concurrent;
using Ooo.Client;
using Rhino;
using Rhino.Commands;
using Rhino.UI;

namespace Ooo.Rhino;

/// <summary>
/// When Dood is active but a sheet has no vault binding yet, ask once whether
/// to run OooConnect before History capture or Seal.
/// </summary>
internal static class ConnectPromptService
{
    private sealed class PromptState
    {
        public bool Declined;
        public bool PromptShown;
    }

    private static readonly ConcurrentDictionary<uint, PromptState> ByDoc = new();

    internal static void ClearForDocument(uint docSerial) => ByDoc.TryRemove(docSerial, out _);

    /// <summary>
    /// Returns true when this sheet is connected (already or after a successful Connect).
    /// Returns false when the user declined, Echo is not configured, or Connect failed.
    /// </summary>
    internal static bool TryEnsureConnected(RhinoDoc doc, string? triggeringCommand = null)
    {
        if (doc is null) return false;
        if (OooRhinoPlugin.Instance.Client is null) return false;
        if (!OooRhinoFeature.LandEnabled && !EsiPlatformClient.IsConfigured) return false;

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (!string.IsNullOrEmpty(session.ProjectId)) return true;

        var state = ByDoc.GetOrAdd(doc.RuntimeSerialNumber, _ => new PromptState());
        if (state.Declined) return false;

        if (triggeringCommand is not null && IsLowPriorityTrigger(triggeringCommand))
            return false;

        if (!state.PromptShown)
        {
            state.PromptShown = true;
            var vaultHint = DescribeLikelyVault(doc);
            var message =
                "OOO is set up on this PC but this sheet is not connected to a Chronicle vault yet."
                + vaultHint
                + "\n\nConnect now?\n"
                + "Yes runs OooConnect. No keeps modeling without History sync on this sheet "
                + "(run OooConnect or Ctrl+Alt+C later).";

            var answer = Dialogs.ShowMessage(
                message,
                "OOO - connect this sheet?",
                ShowMessageButton.YesNo,
                ShowMessageIcon.Question);

            if (answer != ShowMessageResult.Yes)
            {
                state.Declined = true;
                RhinoApp.WriteLine(
                    "OOO: not connected on this sheet. History capture is off until you run OooConnect.");
                return false;
            }
        }
        else if (triggeringCommand is not null && !IsLowPriorityTrigger(triggeringCommand))
        {
            // Explicit command (OooSeal): retry Connect without another modal.
            RhinoApp.WriteLine("OOO: connecting this sheet…");
            var retry = ConnectService.Connect(doc, quiet: false);
            if (retry != Result.Success)
            {
                RhinoApp.WriteLine(
                    "OOO: connect failed. Fix Dood sign-in (/dood), then run OooConnect or pick a vault in Dood.");
                return false;
            }

            HistoryPanelHost.RefreshAll();
            return !string.IsNullOrEmpty(DocumentSession.ForDocument(doc.RuntimeSerialNumber).ProjectId);
        }
        else
        {
            // EndCommand path: user already chose Yes once but Connect failed; do not loop dialogs.
            return false;
        }

        RhinoApp.WriteLine("OOO: connecting this sheet…");
        var connect = ConnectService.Connect(doc, quiet: false);
        if (connect != Result.Success)
        {
            RhinoApp.WriteLine(
                "OOO: connect failed. Fix Dood sign-in (/dood), then run OooConnect or pick a vault in Dood.");
            return false;
        }

        HistoryPanelHost.RefreshAll();
        return !string.IsNullOrEmpty(DocumentSession.ForDocument(doc.RuntimeSerialNumber).ProjectId);
    }

    private static string DescribeLikelyVault(RhinoDoc doc)
    {
        if (PendingVaultCheckout.TryGet(out _, out var folder, out var label, out _))
        {
            var name = string.IsNullOrWhiteSpace(label) ? "your Ooo vault" : $"\"{label.Trim()}\"";
            return $"\n\nVault from Ooo: {name}."
                   + (string.IsNullOrWhiteSpace(folder)
                       ? ""
                       : $"\nSave into {folder} if you have not yet.");
        }

        if (!string.IsNullOrWhiteSpace(doc.Path)
            && VaultHome.TryLoadNearDocument(doc.Path, out var home)
            && !string.IsNullOrWhiteSpace(home.Label))
        {
            return $"\n\nVault folder nearby: \"{home.Label.Trim()}\".";
        }

        if (!string.IsNullOrWhiteSpace(doc.Path) && VaultAnchor.TryLoad(doc.Path, out _))
            return "\n\nThis file has a vault anchor on disk.";

        return "";
    }

    /// <summary>Skip connect prompts for pure view / navigation commands during modeling.</summary>
    private static bool IsLowPriorityTrigger(string commandName)
    {
        if (string.IsNullOrWhiteSpace(commandName)) return true;
        // net48: string.Contains(string, StringComparison) is not available.
        return commandName.IndexOf("Zoom", StringComparison.OrdinalIgnoreCase) >= 0
               || commandName.IndexOf("Pan", StringComparison.OrdinalIgnoreCase) >= 0
               || commandName.IndexOf("RotateView", StringComparison.OrdinalIgnoreCase) >= 0
               || commandName.Equals("SetView", StringComparison.OrdinalIgnoreCase)
               || commandName.Equals("NamedView", StringComparison.OrdinalIgnoreCase)
               || commandName.Equals("MaximizeViewport", StringComparison.OrdinalIgnoreCase);
    }
}
