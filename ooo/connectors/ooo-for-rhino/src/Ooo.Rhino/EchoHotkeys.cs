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
/// Register Echo command aliases + default Seal hotkey (Ctrl+Alt+S on Rhino 8+).
/// Claim shortcut only when free; never overwrite user remaps. Ctrl+S stays Save.
/// Rhino 7: aliases only — ShortcutKeySettings APIs used here are Rhino 8+.
/// </summary>
internal static class EchoHotkeys
{
    private const string ClaimFlag = "echo-hotkeys-claimed-v1.txt";
    private const string SealMacro = "_OooSeal";
    private const string ZipMacro = "_OooMergeBranch";

    internal static void RegisterDefaults()
    {
        try
        {
            TryAddAlias("Seal", SealMacro);
            TryAddAlias("Zip", ZipMacro);

#if RHINO7
            // R7 RhinoCommon lacks KeyboardKey / ShortcutKeySettings helpers used below.
            return;
#else
            // First-load claim only.
            var flag = OooLocalStore.PathFor(ClaimFlag);
            if (File.Exists(flag)) return;

            if (TryClaimCtrlAltS(SealMacro))
            {
                try
                {
                    Directory.CreateDirectory(Path.GetDirectoryName(flag)!);
                    File.WriteAllText(flag, "Ctrl+Alt+S=_OooSeal\n");
                }
                catch
                {
                    // alias still registered
                }
                OooLog.Info("OOO: Seal hotkey Ctrl+Alt+S registered (Save stays Ctrl+S).");
            }
            else
            {
                try
                {
                    Directory.CreateDirectory(Path.GetDirectoryName(flag)!);
                    File.WriteAllText(flag, "Ctrl+Alt+S=skipped-already-bound\n");
                }
                catch { /* ignore */ }
                OooLog.Debug("OOO: Ctrl+Alt+S already bound — left user shortcut alone.");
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
            OooLog.Debug($"OOO alias {alias} skipped: {ex.Message}");
        }
    }

#if !RHINO7
    private static bool TryClaimCtrlAltS(string macro)
    {
        try
        {
            var key = KeyboardKey.S;
            var mods = ModifierKey.Control | ModifierKey.Alt;
            if (!ShortcutKeySettings.IsAcceptableKeyCombo(key, mods))
                return false;

            // Leave alone if another macro already owns Ctrl+Alt+S.
            try
            {
                var shortcuts = ShortcutKeySettings.GetShortcuts();
                if (shortcuts is not null)
                {
                    foreach (var sc in shortcuts)
                    {
                        // Best-effort: string form often includes Ctrl+Alt+S.
                        var label = sc.ToString() ?? "";
                        if (label.IndexOf("Ctrl", StringComparison.OrdinalIgnoreCase) < 0) continue;
                        if (label.IndexOf("Alt", StringComparison.OrdinalIgnoreCase) < 0) continue;
                        if (label.IndexOf("+S", StringComparison.OrdinalIgnoreCase) < 0
                            && !label.EndsWith("S", StringComparison.OrdinalIgnoreCase))
                            continue;
                        var existingMacro = "";
                        try { existingMacro = sc.Macro ?? ""; } catch { /* older API */ }
                        if (!string.IsNullOrWhiteSpace(existingMacro)
                            && !IsOurSealMacro(existingMacro))
                            return false;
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
            OooLog.Debug($"OOO Ctrl+Alt+S claim failed: {ex.Message}");
            return false;
        }
    }

    private static bool IsOurSealMacro(string macro)
    {
        var m = (macro ?? "").Trim();
        return string.Equals(m, "_OooSeal", StringComparison.OrdinalIgnoreCase)
               || string.Equals(m, "OooSeal", StringComparison.OrdinalIgnoreCase)
               || string.Equals(m, "Seal", StringComparison.OrdinalIgnoreCase);
    }
#endif
}
