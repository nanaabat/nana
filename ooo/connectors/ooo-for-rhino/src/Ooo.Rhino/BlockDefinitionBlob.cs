using System;
using System.Collections.Generic;
using System.Linq;
using Rhino;
using Rhino.DocObjects;
using Rhino.FileIO;
using Rhino.Geometry;

namespace Ooo.Rhino;

/// <summary>
/// MEMORY #6 — persist block definition geometry once (flat nested refs) and place instances on Land.
/// Format tag: <see cref="Format"/>.
/// </summary>
internal static class BlockDefinitionBlob
{
    internal const string Format = "ooo-rhino-blockdef-v1";

    /// <summary>Serialize an instance definition (nested instances baked flat) into a File3dm blob.</summary>
    internal static byte[]? Serialize(RhinoDoc doc, InstanceDefinition idef)
    {
        if (doc is null || idef is null) return null;

        var geos = new List<GeometryBase>();
        var attrs = new List<ObjectAttributes>();
        CollectFlat(doc, idef, Transform.Identity, geos, attrs, depth: 0);
        if (geos.Count == 0) return null;

        using var file = new File3dm();
        // Also write members as top-level objects so Import can read them without
        // relying on File3dmInstanceDefinition.GetObjects (API varies by RhinoCommon).
        for (var i = 0; i < geos.Count; i++)
        {
            var g = geos[i];
            var a = i < attrs.Count ? attrs[i] : AppearanceState.ForGeometryPool(null);
            if (!TryAddMember(file.Objects, g, a))
                continue;
        }

        var name = string.IsNullOrWhiteSpace(idef.Name) ? "ooo_block" : idef.Name;
        var idx = file.AllInstanceDefinitions.Add(
            name,
            idef.Description ?? "",
            Point3d.Origin,
            geos,
            attrs);
        if (idx < 0)
        {
            // Definition table unavailable — still ship member geometry for Land bake-fallback.
            return file.Objects.Count > 0 ? file.ToByteArray() : null;
        }

        file.Objects.AddInstanceObject(idx, Transform.Identity, AppearanceState.ForGeometryPool(null));
        return file.ToByteArray();
    }

    /// <summary>
    /// Import definition geometry into the live document.
    /// Returns the live InstanceDefinition index, or -1 on failure.
    /// </summary>
    internal static int ImportDefinition(RhinoDoc doc, byte[] bytes, string preferredName)
    {
        if (doc is null || bytes is null || bytes.Length == 0) return -1;

        using var file = File3dm.FromByteArray(bytes);
        if (file is null) return -1;

        var geos = new List<GeometryBase>();
        var attrs = new List<ObjectAttributes>();
        foreach (var obj in file.Objects)
        {
            if (obj?.Geometry is null) continue;
            if (obj.Geometry is InstanceReferenceGeometry) continue;
            geos.Add(obj.Geometry.Duplicate());
            attrs.Add(AppearanceState.ForGeometryPool(obj.Attributes));
        }

        if (geos.Count == 0) return -1;

        var name = preferredName;
        if (string.IsNullOrWhiteSpace(name))
        {
            foreach (var def in file.AllInstanceDefinitions)
            {
                if (def is null) continue;
                if (!string.IsNullOrWhiteSpace(def.Name))
                {
                    name = def.Name;
                    break;
                }
            }
        }
        if (string.IsNullOrWhiteSpace(name))
            name = "ooo_block";

        for (var i = 0; i < doc.InstanceDefinitions.Count; i++)
        {
            var existing = doc.InstanceDefinitions[i];
            if (existing is null || existing.IsDeleted) continue;
            if (!string.Equals(existing.Name, name, StringComparison.Ordinal)) continue;
            var existingObjs = existing.GetObjects();
            if (existingObjs is not null && existingObjs.Length == geos.Count)
                return i;
        }

        var desc = "";
        foreach (var def in file.AllInstanceDefinitions)
        {
            if (def is null) continue;
            desc = def.Description ?? "";
            break;
        }
        return doc.InstanceDefinitions.Add(name, desc, Point3d.Origin, geos, attrs);
    }

    /// <summary>Place an instance of an imported definition at the given world transform.</summary>
    internal static Guid AddInstance(
        RhinoDoc doc,
        int idefIndex,
        Transform worldXf,
        ObjectAttributes? attrs)
    {
        if (idefIndex < 0) return Guid.Empty;
        var a = attrs ?? AppearanceState.ForGeometryPool(null);
        return doc.Objects.AddInstanceObject(idefIndex, worldXf, a);
    }

    private static bool TryAddMember(File3dmObjectTable table, GeometryBase geo, ObjectAttributes attrs)
    {
        try
        {
            switch (geo)
            {
                case Brep b: table.AddBrep(b, attrs); return true;
                case Extrusion e: table.AddExtrusion(e, attrs); return true;
                case Mesh m: table.AddMesh(m, attrs); return true;
                case SubD d: table.AddSubD(d, attrs); return true;
                case Curve c: table.AddCurve(c, attrs); return true;
                case Surface s: table.AddSurface(s, attrs); return true;
                case PointCloud pc: table.AddPointCloud(pc, attrs); return true;
                case Point p: table.AddPoint(p.Location, attrs); return true;
                default: return false;
            }
        }
        catch
        {
            return false;
        }
    }

    private static void CollectFlat(
        RhinoDoc doc,
        InstanceDefinition idef,
        Transform xf,
        List<GeometryBase> geos,
        List<ObjectAttributes> attrs,
        int depth)
    {
        if (idef is null || depth > 8) return;
        RhinoObject[]? members;
        try { members = idef.GetObjects(); }
        catch { return; }
        if (members is null) return;

        foreach (var ro in members)
        {
            if (ro is null || ro.IsDeleted) continue;
            if (ro is InstanceObject nested)
            {
                var nestedDef = nested.InstanceDefinition;
                if (nestedDef is null) continue;
                CollectFlat(doc, nestedDef, xf * nested.InstanceXform, geos, attrs, depth + 1);
                continue;
            }

            if (ro.Geometry is null) continue;
            var g = ro.Geometry.Duplicate();
            g.Transform(xf);
            geos.Add(g);
            attrs.Add(AppearanceState.ForGeometryPool(ro.Attributes));
        }
    }
}
