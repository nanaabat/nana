using System;
using System.IO;
using Rhino.DocObjects;
using Rhino.FileIO;
using Rhino.Geometry;

namespace Ooo.Rhino;

/// <summary>
/// Round-trips a single Rhino object (geometry + attributes) to a portable File3dm byte stream,
/// so genesis geometry can be persisted to the OOO Core pool and rebuilt after a reopen — even when
/// the .3dm on disk was never re-saved with the latest edits.
/// </summary>
internal static class RhinoGeometryBlob
{
    /// <summary>
    /// OOO geometry format tag for these blobs. MUST match the Core's GeometryFormat::OooRhino3dmV1
    /// serde name, which serializes as "ooo-rhino3dm-v1" (kebab-case keeps "3dm" attached to "rhino").
    /// </summary>
    internal const string Format = "ooo-rhino3dm-v1";

    internal static byte[]? Serialize(GeometryBase geometry, ObjectAttributes? attributes)
    {
        if (geometry is null) return null;

        using var file = new File3dm();
        var attrs = attributes ?? new ObjectAttributes();
        if (!AddTo(file.Objects, geometry, attrs))
            return null;

        return file.ToByteArray();
    }

    internal static bool TryDeserialize(byte[] bytes, out GeometryBase? geometry, out ObjectAttributes? attributes)
    {
        geometry = null;
        attributes = null;
        if (bytes is null || bytes.Length == 0) return false;

        // Path 1: in-memory decode. Some RhinoCommon builds hand back an object whose Geometry is
        // null for memory-backed files, so we validate that we actually got geometry before trusting it.
        try
        {
            using var f = File3dm.FromByteArray(bytes);
            if (Extract(f, out geometry, out attributes)) return true;
        }
        catch
        {
            // fall through to the temp-file path
        }

        // Path 2: temp-file decode — the most robust RhinoCommon path. This is what the real
        // close-without-save rebuild relies on, so it must succeed whenever the bytes are a valid .3dm.
        string? tmp = null;
        try
        {
            tmp = Path.Combine(Path.GetTempPath(), "ooo_blob_" + Guid.NewGuid().ToString("N") + ".3dm");
            File.WriteAllBytes(tmp, bytes);
            using var f = File3dm.Read(tmp);
            if (Extract(f, out geometry, out attributes)) return true;
        }
        catch
        {
            return false;
        }
        finally
        {
            if (tmp is not null)
            {
                try { File.Delete(tmp); } catch { /* best effort */ }
            }
        }

        return false;
    }

    /// <summary>
    /// Pulls the first real geometry out of a decoded file, duplicating it (and its attributes) so the
    /// result owns its data and survives after the backing <see cref="File3dm"/> is disposed.
    /// Returns false if the file has no object with non-null geometry.
    /// </summary>
    private static bool Extract(File3dm? file, out GeometryBase? geometry, out ObjectAttributes? attributes)
    {
        geometry = null;
        attributes = null;
        if (file is null) return false;

        foreach (var obj in file.Objects)
        {
            var g = obj?.Geometry;
            if (g is null) continue;

            geometry = g.Duplicate();
            attributes = obj!.Attributes?.Duplicate();
            if (geometry is not null) return true;
        }

        return false;
    }

    private static bool AddTo(File3dmObjectTable table, GeometryBase geo, ObjectAttributes attrs)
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
            case global::Rhino.Geometry.Point p: table.AddPoint(p.Location, attrs); return true;
            default: return false;
        }
    }
}
