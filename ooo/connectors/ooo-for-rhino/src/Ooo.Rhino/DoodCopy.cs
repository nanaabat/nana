using System;

namespace Ooo.Rhino;

/// <summary>
/// User-facing Doud words. Same verbs as the panel and the Rhino command list.
/// Do not mention Ooo*, Core, journal, Chronicle, or other process names here.
/// </summary>
internal static class DoodCopy
{
    public const string ConnectFirst = "Connect first.";
    public const string SignInAgain = "Sign in again, then Connect.";
    public const string NothingToSeal = "Nothing to Seal yet. Model a bit, then try again.";
    public const string SealNeedsName = "Seal needs a name.";
    public const string ConnectThisSheet = "Connect this sheet?";
    public const string ConnectThisSheetBody =
        "Doud can keep Seals and moments for this file.\n\nConnect now?";
    public const string NotConnected = "Not connected.";
    public const string Connecting = "Connecting...";
    public const string Connected = "Connected.";
    public const string ConnectFailed = "Could not connect. Sign in at /dood, then try again.";
    public const string ConnectPickVault =
        "Pick the vault you created on Esi (vault list), then Connect.";
    public const string ConnectLinkFailed =
        "Could not register this vault on Esi. Sign in at /dood, then Connect again.";
    public const string ConnectRevoked =
        "You no longer have access to this vault. The local file is unchanged. Connect will not create a new vault.";
    public const string ConnectViewOnly =
        "View only. History is here. Your role cannot add moments or Seals.";
    public const string ConnectSaveFirst =
        "Save the file so this sheet can live on the vault, then Connect.";
    public const string ConnectSheetFailed =
        "This vault is not on your account yet. Sign in at /dood, then Connect again.";
    public const string ConnectPersonalBranch =
        "Your work is on your branch. Main does not move until an owner promotes it.";
    public const string ConnectEsiRequired =
        "Esi link failed. Chronicle will not get Seals until Connect succeeds.";
    public const string ConnectCoreDown =
        "Cloud is waking up slowly. Check the URL in Doud, then Connect again.";
    public const string NotConnectedHint = "Not connected";
    public const string Connect = "Connect";
    public const string TipConnect = "Bind this sheet to a vault.";
    public const string TipConnected = "This sheet is on a vault and linked to Esi. Click to reconnect.";
    public const string LinePrefix = "Doud:";

    /// <summary>Name used when Seal is clicked with an empty name field.</summary>
    public static string DefaultSealName() => DateTime.Now.ToString("h:mm tt");

    public const string TipSeal = "Name this moment (Save not required).";
    public const string TipName = "Name, then Seal. Moments already push as you work.";
    public const string TipSeals = "Named moments on this sheet.";
    public const string TipMoments = "Every change, pushed via OOO without waiting for Seal.";
    public const string TipThisSeal = "The changes that led here.";
    public const string TipOpen = "See the changes that led here.";
    public const string TipBack = "Back to Seals.";
    public const string TipLand = "Make this moment your Working geometry (exact rebuild). Clicking a row only shows it.";
    public const string TipLatest = "Return to now.";
    public const string TipOptions = "More.";
    public const string TipSetup = "Vault and model.";
    public const string TipTools = "Refresh, Knife, Fork.";
    public const string TipKnife = "Open a new window from here.";
    public const string TipZip = "Bring this sheet to the last Seal.";
    public const string TipFork = "Copy this vault into yours.";
    public const string TipCompare = "Hold now, look at another moment.";
    public const string TipAutoSeal = "Seal on a timer. Click to turn off.";
    public const string TipRefresh = "Reload this list.";
    public const string TipRetry = "Send waiting changes.";
    public const string TipClearQueue = "Discard waiting changes.";
    public const string TipScrub = "Drag to peek (amber). Click a row to stay (blue).";
    public const string TipModel = "Model for this sheet.";
    public const string TipVault = "The vault this sheet is in.";
    public const string TipSheet = "This file in the vault.";
    public const string TipHost = "Which Esi you are on.";
    public const string TipTitle = "Seals and moments on this sheet.";
    public const string TipUpdateBubble = "Install the new Doud version (same as du).";
}
