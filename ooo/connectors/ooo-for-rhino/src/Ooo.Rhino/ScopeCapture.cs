using System;
using System.Collections.Generic;
using System.Linq;
using Rhino;
using Rhino.DocObjects;

namespace Ooo.Rhino;

/// <summary>Tier 3 — collect Rhino layer names as ORWD scope tags for Echo chronicle.</summary>
internal static class ScopeCapture
{
    /// <summary>Unique layer names for the given object ids (current doc).</summary>
    public static string[] AffectedLayers(RhinoDoc doc, IEnumerable<Guid> objectIds)
    {
        if (doc is null) return Array.Empty<string>();

        var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var id in objectIds)
        {
            var obj = doc.Objects.FindId(id);
            if (obj is null || obj.IsDeleted) continue;
            var layer = doc.Layers[obj.Attributes.LayerIndex];
            if (layer is null || string.IsNullOrWhiteSpace(layer.Name)) continue;
            names.Add(layer.Name.Trim());
        }

        return names.OrderBy(n => n, StringComparer.OrdinalIgnoreCase).ToArray();
    }

    /// <summary>Scope tag from current selection — used when refreshing ORWD suggest.</summary>
    public static string? ActiveScopeFromSelection(RhinoDoc doc)
    {
        if (doc is null) return null;
        var selected = doc.Objects.GetSelectedObjects(false, false);
        if (selected is null || !selected.Any()) return null;

        var layers = AffectedLayers(doc, selected.Select(o => o.Id));
        return layers.Length > 0 ? layers[0] : null;
    }
}
