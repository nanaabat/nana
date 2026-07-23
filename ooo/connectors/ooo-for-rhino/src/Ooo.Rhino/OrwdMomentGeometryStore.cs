using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Drawing;
using Rhino;
using Rhino.DocObjects;
using Rhino.Geometry;

namespace Ooo.Rhino;

/// <summary>
/// Local geometry snapshots for Solo ORWD Accept/Seal tips (rec_orwd_*).
/// Echo Land cannot pull these; History clicks restore from here so seals/moments
/// actually show the past massing.
/// </summary>
internal static class OrwdMomentGeometryStore
{
    public const string TipKey = "ooo_orwd_tip";

    private static readonly ConcurrentDictionary<string, Snapshot> ByTip =
        new(StringComparer.Ordinal);

    public sealed class Part
    {
        public double MinX { get; set; }
        public double MinY { get; set; }
        public double MinZ { get; set; }
        public double MaxX { get; set; }
        public double MaxY { get; set; }
        public double MaxZ { get; set; }
        public string Name { get; set; } = "";
        public string Layer { get; set; } = "ORWD::walls";
        public int R { get; set; }
        public int G { get; set; }
        public int B { get; set; }
    }

    public sealed class Snapshot
    {
        public string TipId { get; set; } = "";
        public string Label { get; set; } = "";
        public List<Part> Parts { get; set; } = new();
    }

    public static bool Has(string? tipId) =>
        !string.IsNullOrWhiteSpace(tipId) && ByTip.ContainsKey(tipId!);

    /// <summary>Capture all ORWD-accepted (or preview) boxes for a tip id.</summary>
    public static int CaptureFromDoc(RhinoDoc? doc, string tipId, string? label = null)
    {
        if (doc is null || string.IsNullOrWhiteSpace(tipId)) return 0;

        var parts = new List<Part>();
        foreach (var obj in doc.Objects)
        {
            if (obj is null || obj.IsDeleted) continue;
            var accepted = obj.Attributes.GetUserString(OrwdAuthorPreview.AcceptedKey) == "1";
            var preview = obj.Attributes.GetUserString(OrwdAuthorPreview.AttrKey) == "1";
            if (!accepted && !preview) continue;

            var bb = obj.Geometry?.GetBoundingBox(true) ?? BoundingBox.Empty;
            if (!bb.IsValid) continue;

            var color = obj.Attributes.ObjectColor;
            if (obj.Attributes.ColorSource == ObjectColorSource.ColorFromLayer
                && obj.Attributes.LayerIndex >= 0
                && obj.Attributes.LayerIndex < doc.Layers.Count)
                color = doc.Layers[obj.Attributes.LayerIndex].Color;

            var layerName = "ORWD::walls";
            if (obj.Attributes.LayerIndex >= 0 && obj.Attributes.LayerIndex < doc.Layers.Count)
                layerName = doc.Layers[obj.Attributes.LayerIndex].Name ?? layerName;

            parts.Add(new Part
            {
                MinX = bb.Min.X,
                MinY = bb.Min.Y,
                MinZ = bb.Min.Z,
                MaxX = bb.Max.X,
                MaxY = bb.Max.Y,
                MaxZ = bb.Max.Z,
                Name = obj.Attributes.Name ?? "ORWD part",
                Layer = layerName,
                R = color.R,
                G = color.G,
                B = color.B,
            });

            var attrs = obj.Attributes.Duplicate();
            attrs.SetUserString(TipKey, tipId);
            doc.Objects.ModifyAttributes(obj.Id, attrs, quiet: true);
        }

        if (parts.Count == 0) return 0;

        ByTip[tipId] = new Snapshot
        {
            TipId = tipId,
            Label = label ?? "",
            Parts = parts,
        };
        return parts.Count;
    }

    /// <summary>
    /// Replace current ORWD author geometry with the snapshot for tipId.
    /// Returns how many parts were restored.
    /// </summary>
    public static int Restore(RhinoDoc? doc, string tipId)
    {
        if (doc is null || string.IsNullOrWhiteSpace(tipId)) return 0;
        if (!ByTip.TryGetValue(tipId, out var snap) || snap.Parts.Count == 0)
            return 0;

        OrwdAuthorPreview.Clear(doc);
        OrwdAuthorPreview.ClearAccepted(doc);

        var n = 0;
        foreach (var p in snap.Parts)
        {
            var min = new Point3d(p.MinX, p.MinY, p.MinZ);
            var max = new Point3d(p.MaxX, p.MaxY, p.MaxZ);
            var bb = new BoundingBox(min, max);
            if (!bb.IsValid) continue;
            var box = new Box(bb);
            var brep = box.ToBrep();
            if (brep is null) continue;

            var color = Color.FromArgb(p.R, p.G, p.B);
            var layerIndex = EnsureLayer(doc, p.Layer, color);
            var attrs = new ObjectAttributes
            {
                Name = p.Name,
                LayerIndex = layerIndex,
                ColorSource = ObjectColorSource.ColorFromLayer,
                ObjectColor = color,
            };
            attrs.SetUserString(OrwdAuthorPreview.AcceptedKey, "1");
            attrs.SetUserString(TipKey, tipId);
            if (doc.Objects.AddBrep(brep, attrs) != Guid.Empty)
                n++;
        }

        if (n > 0)
            doc.Views.Redraw();
        return n;
    }

    private static int EnsureLayer(RhinoDoc doc, string layerName, Color color)
    {
        var existing = doc.Layers.FindName(layerName);
        if (existing is not null)
            return existing.Index;

        var layer = new Layer { Name = layerName, Color = color };
        var idx = doc.Layers.Add(layer);
        return idx >= 0 ? idx : doc.Layers.CurrentLayerIndex;
    }
}
