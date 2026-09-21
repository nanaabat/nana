using System;
using Rhino;
using Rhino.ApplicationSettings;
#if !RHINO7
using System.IO;
using System.Linq;
using Rhino.UI;
#endif

namespace Ooo.Rhino;

/// <summary>
/// Register Echo command aliases + default hotkeys (Rhino 8+).
/// Claim shortcuts only when free; never overwrite user remaps. Ctrl+S stays Save.
/// Rhino 7: aliases only — ShortcutKeySettings APIs used here are Rhino 8+.
/// </summary>
internal static class EchoHotkeys
{
    private const string ClaimFlag = "echo-hotkeys-claimed-v3.txt";
    private const string SealMacro = "_DoodSeal";
    private const string ZipMacro = "_OooMergeBranch";
    private const string ConnectMacro = "_DoodConnect";
    private const string MakeVaultMacro = "_Ooo";
    private const string ShowHistoryMacro = "_Dood";
    private const string HistoryGoMacro = "_OooHistoryGo";

    internal static void RegisterDefaults()
    {
        try
        {
            TryAddAlias("Seal", SealMacro);
            TryAddAlias("ds", SealMacro);
            // Product name + short aliases open the Dood panel.
            TryAddAlias("Dood", ShowHistoryMacro);
            TryAddAlias("do", ShowHistoryMacro);
            TryAddAlias("dd", ShowHistoryMacro);
            TryAddAlias("OS", SealMacro);
            TryAddAlias("dc", ConnectMacro);
            TryAddAlias("OC", ConnectMacro);
            TryAddAlias("Zip", ZipMacro);
            TryAddAlias("HistoryGo", HistoryGoMacro);
            TryAddAlias("SessionTest", "_OooManualSessionTest");
            TryAddAlias("OooSessionTest", "_OooManualSessionTest");
            // Time Machine human gate (no auto popup): travel to Seal/Moment, type these, then edit.
            TryAddAlias("StayOnMain", "_OooStayOnMain");
            TryAddAlias("StayOnParent", "_OooStayOnMain");
            TryAddAlias("BranchMerge", "_OooBranchMerge");
            TryAddAlias("BranchExplore", "_OooBranchExplore");
            TryAddAlias("MakeBranch", "_OooBranchExplore");
            // Give Rhino back Connect / History / Join / ShowHistory.
            TryRemoveStolenAlias("Connect");
            TryRemoveStolenAlias("History");
            TryRemoveStolenAlias("ShowHistory");
            TryRemoveStolenAlias("Join");
            TryRemoveStolenAlias("OSH");
            TryAddAlias("DoodVersion", "_DoodVersion");
            TryAddAlias("dv", "_DoodVersion");
            TryAddAlias("DoodCheckUpdates", "_DoodCheckUpdates");
            TryAddAlias("dcU", "_DoodCheckUpdates");
            TryAddAlias("dcu", "_DoodCheckUpdates");
            TryAddAlias("DoodUpdate", "_DoodUpdate");
            TryAddAlias("du", "_DoodUpdate");

#if RHINO7
            // R7 RhinoCommon lacks KeyboardKey / ShortcutKeySettings helpers used below.
            return;
#else
            // Ctrl+Alt family: Echo owns these chords when free.
            if (TryClaimChord(KeyboardKey.O, ModifierKey.Control | ModifierKey.Alt, MakeVaultMacro, "Ctrl+Alt+O"))
                OooLog.Info("OOO: Ooo (new vault) hotkey Ctrl+Alt+O registered.");
            if (TryClaimChord(KeyboardKey.C, ModifierKey.Control | ModifierKey.Alt, ConnectMacro, "Ctrl+Alt+C"))
                OooLog.Info("Dood: Connect hotkey Ctrl+Alt+C registered.");
            if (TryClaimChord(KeyboardKey.H, ModifierKey.Control | ModifierKey.Alt, ShowHistoryMacro, "Ctrl+Alt+H"))
                OooLog.Info("Dood: panel hotkey Ctrl+Alt+H registered.");
            if (TryClaimChord(KeyboardKey.G, ModifierKey.Control | ModifierKey.Alt, HistoryGoMacro, "Ctrl+Alt+G"))
                OooLog.Info("OOO: HistoryGo Switcher hotkey Ctrl+Alt+G registered.");

            // Seal Ctrl+Alt+S: first-load claim only (never steal after user remaps).
            var flag = OooLocalStore.PathFor(ClaimFlag);
            if (File.Exists(flag)) return;

            var claimed = new System.Collections.Generic.List<string>();
            if (TryClaimChord(KeyboardKey.S, ModifierKey.Control | ModifierKey.Alt, SealMacro, "Ctrl+Alt+S"))
            {
                claimed.Add("Ctrl+Alt+S=_OooSeal");
                OooLog.Info("Dood: Seal hotkey Ctrl+Alt+S registered (Save stays Ctrl+S).");
            }
            else
            {
                claimed.Add("Ctrl+Alt+S=skipped-already-bound");
                OooLog.Debug("OOO: Ctrl+Alt+S already bound, left user shortcut alone.");
            }

            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(flag)!);
                File.WriteAllText(flag, string.Join("\n", claimed) + "\n");
            }
            catch
            {
                // aliases still registered
            }
#endif
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO Echo hotkeys skipped: {ex.Message}");
        }
    }

    private static void TryAddAlias(string alias, string macro)
    {
        try
        {
            if (CommandAliasList.IsAlias(alias)) return;
            CommandAliasList.Add(alias, macro);
        }
        catch (Exception ex)
        {
            OooLog.Debug($"Dood alias {alias} skipped: {ex.Message}");
        }
    }

    /// <summary>Drop aliases that stole Rhino commands if they still point at Dood/OOO macros.</summary>
    private static void TryRemoveStolenAlias(string alias)
    {
        try
        {
            if (!CommandAliasList.IsAlias(alias)) return;
            var macro = "";
            try { macro = CommandAliasList.GetMacro(alias) ?? ""; }
            catch { return; }
            var a = macro.Trim().TrimStart('_');
            if (a.StartsWith("Ooo", StringComparison.OrdinalIgnoreCase)
                || a.StartsWith("Dood", StringComparison.OrdinalIgnoreCase))
            {
                CommandAliasList.Delete(alias);
            }
        }
        catch (Exception ex)
        {
            OooLog.Debug($"Dood alias {alias} keep: {ex.Message}");
        }
    }

#if !RHINO7
    private static bool TryClaimChord(
        KeyboardKey key,
        ModifierKey mods,
        string macro,
        string chordLabel)
    {
        try
        {
            if (!ShortcutKeySettings.IsAcceptableKeyCombo(key, mods))
                return false;

            // Leave alone if another macro already owns this chord.
            try
            {
                var shortcuts = ShortcutKeySettings.GetShortcuts();
                if (shortcuts is not null)
                {
                    foreach (var sc in shortcuts)
                    {
                        var label = sc.ToString() ?? "";
                        if (!LabelLooksLikeChord(label, chordLabel)) continue;
                        var existingMacro = "";
                        try { existingMacro = sc.Macro ?? ""; } catch { /* older API */ }
                        if (!string.IsNullOrWhiteSpace(existingMacro))
                        {
                            // Ours or someone else's — do not overwrite either way.
                            return false;
                        }
                    }
                }
            }
            catch
            {
                // proceed to claim
            }

            ShortcutKeySettings.SetMacro(key, mods, macro);
            return true;
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO {chordLabel} claim failed: {ex.Message}");
            return false;
        }
    }

    private static bool LabelLooksLikeChord(string label, string chordLabel)
    {
        // chordLabel like "Ctrl+Alt+S"
        var parts = chordLabel.Split('+');
        if (parts.Length < 2) return false;
        var key = parts[parts.Length - 1];
        foreach (var part in parts)
        {
            if (label.IndexOf(part, StringComparison.OrdinalIgnoreCase) < 0)
                return false;
        }
        // Avoid matching Ctrl+Alt+Shift+S when we want Ctrl+Alt+S.
        if (parts.Length == 2
            && label.IndexOf("Shift", StringComparison.OrdinalIgnoreCase) >= 0)
            return false;
        if (parts.Length == 3
            && !parts.Any(p => p.Equals("Shift", StringComparison.OrdinalIgnoreCase))
            && label.IndexOf("Shift", StringComparison.OrdinalIgnoreCase) >= 0)
            return false;
        return label.IndexOf("+" + key, StringComparison.OrdinalIgnoreCase) >= 0
               || label.EndsWith(key, StringComparison.OrdinalIgnoreCase);
    }

    private static bool IsOurMacro(string existing, string ours)
    {
        var a = (existing ?? "").Trim().TrimStart('_');
        var b = (ours ?? "").Trim().TrimStart('_');
        if (string.Equals(a, b, StringComparison.OrdinalIgnoreCase)) return true;
        // Aliases that resolve to the same command.
        if (string.Equals(b, "DoodSeal", StringComparison.OrdinalIgnoreCase)
            && (string.Equals(a, "Seal", StringComparison.OrdinalIgnoreCase)
                || string.Equals(a, "OooSeal", StringComparison.OrdinalIgnoreCase)
                || string.Equals(a, "ds", StringComparison.OrdinalIgnoreCase)
                || string.Equals(a, "OS", StringComparison.OrdinalIgnoreCase)))
            return true;
        if (string.Equals(b, "DoodConnect", StringComparison.OrdinalIgnoreCase)
            && (string.Equals(a, "OooConnect", StringComparison.OrdinalIgnoreCase)
                || string.Equals(a, "dc", StringComparison.OrdinalIgnoreCase)
                || string.Equals(a, "OC", StringComparison.OrdinalIgnoreCase)
                || string.Equals(a, "Connect", StringComparison.OrdinalIgnoreCase)))
            return true;
        if (string.Equals(b, "Ooo", StringComparison.OrdinalIgnoreCase))
            return true;
        if (string.Equals(b, "OooShowHistory", StringComparison.OrdinalIgnoreCase)
            && (string.Equals(a, "ShowHistory", StringComparison.OrdinalIgnoreCase)
                || string.Equals(a, "History", StringComparison.OrdinalIgnoreCase)
                || string.Equals(a, "OSH", StringComparison.OrdinalIgnoreCase)
                || string.Equals(a, "Dood", StringComparison.OrdinalIgnoreCase)
                || string.Equals(a, "do", StringComparison.OrdinalIgnoreCase)
                || string.Equals(a, "dd", StringComparison.OrdinalIgnoreCase)))
            return true;
        if (string.Equals(b, "Dood", StringComparison.OrdinalIgnoreCase)
            && (string.Equals(a, "OooShowHistory", StringComparison.OrdinalIgnoreCase)
                || string.Equals(a, "ShowHistory", StringComparison.OrdinalIgnoreCase)))
            return true;
        if (string.Equals(b, "OooHistoryGo", StringComparison.OrdinalIgnoreCase)
            && string.Equals(a, "HistoryGo", StringComparison.OrdinalIgnoreCase))
            return true;
        return false;
    }
#endif
}
