using System;
using System.Collections.Generic;
using System.IO;
using Rhino;
using Rhino.DocObjects;
using Rhino.Geometry;

namespace Ooo.Rhino;

/// <summary>
/// Lightweight display mesh for Time Machine orbit.
/// Not the .3dm. Seal and moment stills stay pictures; this is the rotatable model.
/// </summary>
internal static class SealDisplayMesh
{
    public const int MaxTriangles = 48000;
    const int MaxBytes = 1_800_000;

    public static byte[]? Capture(RhinoDoc doc)
    {
        if (doc == null) return null;
        var parts = new List<Mesh>();
        try
        {
            var filter = ObjectType.Mesh | ObjectType.Brep | ObjectType.Extrusion | ObjectType.Surface;
            foreach (var obj in doc.Objects.GetObjectList(filter))
            {
                if (obj == null || obj.IsDeleted || !obj.Visible) continue;
                Collect(obj.Geometry, parts);
            }
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO: display mesh skipped - {ex.Message}");
            return null;
        }

        if (parts.Count == 0) return null;

        var joined = new Mesh();
        foreach (var part in parts)
        {
            if (part == null || part.Faces.Count == 0) continue;
            joined.Append(part);
            part.Dispose();
        }

        if (joined.Faces.Count == 0)
        {
            joined.Dispose();
            return null;
        }

        joined.Faces.ConvertQuadsToTriangles();
        joined.Compact();
        if (joined.Faces.Count > MaxTriangles)
        {
            try
            {
                joined.Reduce(MaxTriangles, true, 5, false);
            }
            catch
            {
                /* keep the dense mesh and drop it below if the bytes are too big */
            }
        }

        var bytes = Encode(joined);
        joined.Dispose();
        if (bytes == null || bytes.Length < 16 || bytes.Length > MaxBytes) return null;
        return bytes;
    }

    static void Collect(GeometryBase? geometry, List<Mesh> parts)
    {
        if (geometry == null) return;
        switch (geometry)
        {
            case Mesh mesh when mesh.Faces.Count > 0:
                var copy = mesh.DuplicateMesh();
                if (copy != null) parts.Add(copy);
                return;
            case Brep brep:
                AddBrep(brep, parts);
                return;
            case Extrusion extrusion:
                var fromExtrusion = extrusion.ToBrep();
                if (fromExtrusion != null) AddBrep(fromExtrusion, parts);
                return;
            case Surface surface:
                var fromSurface = Brep.CreateFromSurface(surface);
                if (fromSurface != null) AddBrep(fromSurface, parts);
                return;
        }
    }

    static void AddBrep(Brep brep, List<Mesh> parts)
    {
        Mesh[]? created;
        try
        {
            created = Mesh.CreateFromBrep(brep, MeshingParameters.FastRenderMesh);
        }
        catch
        {
            return;
        }
        if (created == null) return;
        foreach (var mesh in created)
        {
            if (mesh != null && mesh.Faces.Count > 0) parts.Add(mesh);
        }
    }

    /// <summary>OOOM + uint32 verts + uint32 tris + float32 xyz + uint32 indices. Little-endian.</summary>
    static byte[]? Encode(Mesh mesh)
    {
        var verts = mesh.Vertices.Count;
        var faces = mesh.Faces.Count;
        if (verts <= 0 || faces <= 0) return null;
        using var ms = new MemoryStream(12 + verts * 12 + faces * 12);
        using var bw = new BinaryWriter(ms);
        bw.Write((byte)'O');
        bw.Write((byte)'O');
        bw.Write((byte)'O');
        bw.Write((byte)'M');
        bw.Write(verts);
        bw.Write(faces);
        for (var i = 0; i < verts; i++)
        {
            var v = mesh.Vertices[i];
            bw.Write(v.X);
            bw.Write(v.Y);
            bw.Write(v.Z);
        }
        for (var i = 0; i < faces; i++)
        {
            var f = mesh.Faces[i];
            bw.Write(f.A);
            bw.Write(f.B);
            bw.Write(f.C);
        }
        bw.Flush();
        return ms.ToArray();
    }
}
