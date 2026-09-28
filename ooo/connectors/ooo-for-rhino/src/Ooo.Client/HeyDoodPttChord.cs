using System;
using System.Collections.Generic;

namespace Ooo.Client;

/// <summary>
/// Push-to-talk chord labels shared by Rhino and Illustrator.
/// Default is Ctrl+Shift+Space. Win+D is Windows Show Desktop and is never the default.
/// A stored Win+D (or "show desktop") chord is migrated on load.
/// </summary>
public static class HeyDoodPttChord
{
    public const int VkSpace = 0x20;
    public const int VkShift = 0x10;
    public const int VkControl = 0x11;
    public const int VkMenu = 0x12;
    public const int VkLwin = 0x5B;

    public const string DefaultChord = "Ctrl+Shift+Space";

    public static readonly string[] DefaultFallbacks = { "Ctrl+Alt+Space", "Ctrl+Shift+D" };

    public static bool IsRetiredShowDesktop(string? label)
    {
        var compact = Compact(label);
        return compact is "WIN+D" or "WINDOWS+D" or "META+D" or "OS+D"
            or "SHOWDESKTOP" or "WINDOWSSHOWDESKTOP" or "WINSHOWDESKTOP";
    }

    /// <summary>Stored chord, or the default when the file still says Win+D / Show Desktop.</summary>
    public static string MigrateStoredChord(string? chord)
    {
        if (string.IsNullOrWhiteSpace(chord) || IsRetiredShowDesktop(chord))
            return DefaultChord;
        return chord.Trim();
    }

    /// <summary>
    /// Old installer pair was Win+Shift+D then Ctrl+Shift+D. Reset that pair when migrating off Show Desktop.
    /// </summary>
    public static bool ShouldResetFallbacks(IReadOnlyList<string>? fallbacks)
    {
        if (fallbacks is null || fallbacks.Count == 0) return true;
        if (fallbacks.Count != 2) return false;
        var a = Compact(fallbacks[0]);
        var b = Compact(fallbacks[1]);
        return (a == "WIN+SHIFT+D" && b == "CTRL+SHIFT+D")
            || (a == "CTRL+SHIFT+D" && b == "WIN+SHIFT+D");
    }

    public static bool TryParse(string? label, out int[] virtualKeys)
    {
        virtualKeys = Array.Empty<int>();
        if (string.IsNullOrWhiteSpace(label)) return false;
        var keys = new HashSet<int>();
        foreach (var raw in label.Split('+'))
        {
            var part = raw.Trim();
            if (part.Length == 0) continue;
            var p = part.ToUpperInvariant();
            switch (p)
            {
                case "WIN":
                case "WINDOWS":
                case "META":
                    keys.Add(VkLwin);
                    break;
                case "CTRL":
                case "CONTROL":
                    keys.Add(VkControl);
                    break;
                case "SHIFT":
                    keys.Add(VkShift);
                    break;
                case "ALT":
                case "MENU":
                    keys.Add(VkMenu);
                    break;
                case "SPACE":
                case "SPACEBAR":
                case "SPC":
                    keys.Add(VkSpace);
                    break;
                default:
                    if (p.Length == 1)
                        keys.Add(char.ToUpperInvariant(p[0]));
                    else
                        return false;
                    break;
            }
        }

        if (keys.Count == 0) return false;
        var list = new int[keys.Count];
        keys.CopyTo(list);
        virtualKeys = list;
        return true;
    }

    public static string Compact(string? label)
    {
        if (string.IsNullOrWhiteSpace(label)) return "";
        var chars = new List<char>(label.Length);
        foreach (var c in label)
        {
            if (char.IsWhiteSpace(c) || c is '-' or '_') continue;
            chars.Add(char.ToUpperInvariant(c));
        }
        return new string(chars.ToArray());
    }
}
