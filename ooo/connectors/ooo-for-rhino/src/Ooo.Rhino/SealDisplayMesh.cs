using System;
using System.Collections.Generic;
using System.IO;
using Ooo.Client;
using Rhino;
using Rhino.DocObjects;
using Rhino.Geometry;

namespace Ooo.Rhino;

/// <summary>
/// Display meshes for Time Machine orbit. Not the .3dm.
/// Each visible object is one content-addressed piece: local-frame triangles plus a placement matrix.
/// An unchanged shape keeps its hash, so the next Seal does not upload those bytes again.
/// </summary>
internal static class SealDisplayMesh
{
    public const int MaxTriangles = 48000;
    const int MaxBytes = 1_800_000;
    const int MaxPieces = 48;
    const double Grid = 0.0001;

    public static IReadOnlyList<EsiPlatformClient.DisplayMeshPiece> CapturePieces(RhinoDoc doc)
    {
        var empty = new List<EsiPlatformClient.DisplayMeshPiece>();
        if (doc == null) return empty;

        var meshes = new List<Mesh>();
        try
        {
            var filter = ObjectType.Mesh | ObjectType.Brep | ObjectType.Extrusion | ObjectType.Surface;
            foreach (var obj in doc.Objects.GetObjectList(filter))
            {
                if (obj == null || obj.IsDeleted || !obj.Visible) continue;
                var parts = new List<Mesh>();
                try
                {
                    Collect(obj.Geometry, parts);
                    var joined = Join(parts);
                    if (joined != null) meshes.Add(joined);
                }
                catch (Exception ex)
                {
                    OooLog.Debug($"OOO: display mesh object skipped - {ex.Message}");
                }
                finally
                {
                    foreach (var part in parts) part?.Dispose();
                }
            }

            if (meshes.Count == 0) return empty;
            if (meshes.Count > MaxPieces)
            {
                var one = Capture(doc);
                return one == null
                    ? empty
                    : new List<EsiPlatformClient.DisplayMeshPiece>
                    {
                        new EsiPlatformClient.DisplayMeshPiece(one, EsiPlatformClient.DisplayMeshPiece.IdentityMatrix()),
                    };
            }

            FitTriangleBudget(meshes);
            var pieces = new List<EsiPlatformClient.DisplayMeshPiece>();
            foreach (var mesh in meshes)
            {
                var encoded = EncodeLocal(mesh);
                if (encoded == null) continue;
                if (encoded.Value.Bytes.Length > MaxBytes) continue;
                pieces.Add(new EsiPlatformClient.DisplayMeshPiece(encoded.Value.Bytes, encoded.Value.Matrix));
            }

            return FitByteBudget(pieces);
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO: display mesh skipped - {ex.Message}");
            return empty;
        }
        finally
        {
            foreach (var mesh in meshes) mesh?.Dispose();
        }
    }

    /// <summary>One joined world-space mesh. Used when a model has too many objects to piece apart.</summary>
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

        var joined = Join(parts);
        foreach (var part in parts) part?.Dispose();
        if (joined == null) return null;
        try
        {
            if (joined.Faces.Count > MaxTriangles)
            {
                try { joined.Reduce(MaxTriangles, true, 5, false); }
                catch { /* drop below if the bytes are too big */ }
            }
            var bytes = Encode(joined);
            if (bytes == null || bytes.Length < 16 || bytes.Length > MaxBytes) return null;
            return bytes;
        }
        finally
        {
            joined.Dispose();
        }
    }

    static void FitTriangleBudget(List<Mesh> meshes)
    {
        var faces = 0;
        foreach (var mesh in meshes) faces += mesh.Faces.Count;
        if (faces <= MaxTriangles || faces <= 0) return;
        foreach (var mesh in meshes)
        {
            var allow = Math.Max(32, (int)((long)MaxTriangles * mesh.Faces.Count / faces));
            if (mesh.Faces.Count <= allow) continue;
            try { mesh.Reduce(allow, true, 5, false); }
            catch { /* keep it; the byte cap can still drop it */ }
        }
    }

    static List<EsiPlatformClient.DisplayMeshPiece> FitByteBudget(List<EsiPlatformClient.DisplayMeshPiece> pieces)
    {
        pieces.Sort((a, b) => b.Bytes.Length.CompareTo(a.Bytes.Length));
        var kept = new List<EsiPlatformClient.DisplayMeshPiece>();
        var total = 0;
        foreach (var piece in pieces)
        {
            if (piece.Bytes.Length > MaxBytes) continue;
            if (kept.Count > 0 && total + piece.Bytes.Length > MaxBytes) continue;
            kept.Add(piece);
            total += piece.Bytes.Length;
        }
        return kept;
    }

    static Mesh? Join(List<Mesh> parts)
    {
        if (parts.Count == 0) return null;
        var joined = new Mesh();
        foreach (var part in parts)
        {
            if (part == null || part.Faces.Count == 0) continue;
            joined.Append(part);
        }
        if (joined.Faces.Count == 0)
        {
            joined.Dispose();
            return null;
        }
        joined.Faces.ConvertQuadsToTriangles();
        joined.Compact();
        return joined;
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

    static (byte[] Bytes, float[] Matrix)? EncodeLocal(Mesh mesh)
    {
        if (mesh.Faces.Count == 0 || mesh.Vertices.Count == 0) return null;
        var bbox = mesh.GetBoundingBox(true);
        if (!bbox.IsValid) return Encode(mesh) is byte[] raw
            ? (raw, EsiPlatformClient.DisplayMeshPiece.IdentityMatrix())
            : null;

        var ox = Quantize(bbox.Min.X);
        var oy = Quantize(bbox.Min.Y);
        var oz = Quantize(bbox.Min.Z);
        for (var i = 0; i < mesh.Vertices.Count; i++)
        {
            var v = mesh.Vertices[i];
            mesh.Vertices.SetVertex(i, Quantize(v.X) - ox, Quantize(v.Y) - oy, Quantize(v.Z) - oz);
        }
        var bytes = Encode(mesh);
        if (bytes == null) return null;
        return (bytes, EsiPlatformClient.DisplayMeshPiece.Translation(ox, oy, oz));
    }

    static float Quantize(double value)
    {
        return (float)(Math.Round(value / Grid) * Grid);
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
