using System;
using System.Collections.Generic;

namespace Ooo.Client;

/// <summary>
/// Canonical CAD host ToolRefs for Echo sync + ORWD patterns.
/// Every connector sets <see cref="HistoryEntry.HostTool"/> to one of these
/// (or a future registered id) — Echo/ORWD must not assume Rhino.
/// </summary>
public static class CadHostTool
{
    public const string Rhino = "rhino";
    public const string Revit = "revit";
    public const string Grasshopper = "grasshopper";
    public const string Illustrator = "illustrator";
    public const string Indesign = "indesign";
    public const string Autocad = "autocad";
    public const string Solidworks = "solidworks";
    public const string Blender = "blender";
    public const string Sketchup = "sketchup";
    public const string Archicad = "archicad";
    public const string Vectorworks = "vectorworks";
    public const string Esi = "esi";
    public const string Unknown = "unknown";

    private static readonly Dictionary<string, string> Aliases = new(StringComparer.OrdinalIgnoreCase)
    {
        ["rhino3d"] = Rhino,
        ["rhino-3d"] = Rhino,
        ["ai"] = Illustrator,
        ["adobeillustrator"] = Illustrator,
        ["adobe-illustrator"] = Illustrator,
        ["id"] = Indesign,
        ["adobeindesign"] = Indesign,
        ["gh"] = Grasshopper,
        ["aca"] = Autocad,
        ["auto-cad"] = Autocad,
        ["sw"] = Solidworks,
    };

    /// <summary>Normalize connector-reported tool to a stable ToolRef.</summary>
    public static string Normalize(string? tool)
    {
        if (string.IsNullOrWhiteSpace(tool)) return Unknown;
        var raw = tool.Trim().ToLowerInvariant();
        if (Aliases.TryGetValue(raw, out var aliased)) return aliased;
        var cleaned = System.Text.RegularExpressions.Regex.Replace(raw, @"[^a-z0-9_-]", "");
        if (cleaned.Length > 32) cleaned = cleaned.Substring(0, 32);
        return string.IsNullOrEmpty(cleaned) ? Unknown : cleaned;
    }
}
