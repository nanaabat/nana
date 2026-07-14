using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.Json;
using Ooo.Client;
using Rhino;
using Rhino.DocObjects;
using Rhino.Geometry;

namespace Ooo.Rhino;

/// <summary>
/// Apply MistOps into the Rhino document (host adapter).
/// Spatial sets use absolute matrices; geometry.set pulls pool blobs; observe mode tints.
/// </summary>
public static class MistOpApply
{
    public static int ApplyOps(
        RhinoDoc doc,
        DocumentSession session,
        IEnumerable<MistOpDto> ops,
        bool observeTint,
        OooHttpClient? client = null)
    {
        var applied = 0;
        foreach (var op in ops)
        {
            if (op is null || string.IsNullOrWhiteSpace(op.Channel)) continue;
            var channel = op.Channel.Trim().ToLowerInvariant();
            if (channel is "spatial.set" or "spatial")
            {
                if (TryApplySpatial(doc, session, op, observeTint))
                    applied++;
            }
            else if (channel is "node.add" or "add")
            {
                if (client is not null && TryApplyNodeAdd(doc, session, client, op, observeTint))
                    applied++;
            }
            else if (channel is "geometry.set" or "geometry")
            {
                if (client is not null)
                {
                    if (session.TryGetGuidForNode(op.NodeId, out _))
                    {
                        if (TryApplyGeometry(doc, session, client, op, observeTint))
                            applied++;
                    }
                    else if (TryApplyNodeAdd(doc, session, client, op, observeTint))
                    {
                        applied++;
                    }
                }
            }
            else if (channel is "material.set" or "material")
            {
                if (client is not null && TryApplyMaterial(doc, session, client, op, observeTint))
                    applied++;
            }
            else if (channel is "link.bind")
            {
                MistComposition.ApplyLinkBindOp(session, op);
                applied++;
            }
            else if (channel is "node.delete" or "delete")
            {
                if (TryHideNode(doc, session, op.NodeId))
                    applied++;
            }
        }
        if (applied > 0)
            doc.Views.Redraw();
        return applied;
    }

    private static bool TryApplySpatial(
        RhinoDoc doc,
        DocumentSession session,
        MistOpDto op,
        bool observeTint)
    {
        if (string.IsNullOrWhiteSpace(op.NodeId)) return false;
        if (!session.TryGetGuidForNode(op.NodeId, out var guid)) return false;
        var obj = doc.Objects.FindId(guid);
        if (obj is null || obj.IsDeleted || obj.Geometry is null) return false;

        var matrix = ReadMatrix(op.Payload);
        if (matrix is not { Length: 16 }) return false;

        var delta = RhinoTransformUtil.LandDeltaFromFingerprint(obj, matrix);
        if (!delta.IsValid) return false;

        doc.Objects.Transform(guid, delta, true);
        session.UpdateMatrix(guid, matrix);

        if (observeTint)
            TintObject(doc, guid);

        return true;
    }

    /// <summary>
    /// Pull content-addressed geometry from the pool and replace the viewport object (identity pose + matrix).
    /// </summary>
    private static bool TryApplyGeometry(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        MistOpDto op,
        bool observeTint)
    {
        if (string.IsNullOrWhiteSpace(op.NodeId) || string.IsNullOrEmpty(session.ProjectId))
            return false;
        if (!session.TryGetGuidForNode(op.NodeId, out var guid)) return false;
        var obj = doc.Objects.FindId(guid);
        if (obj is null || obj.IsDeleted) return false;

        var hash = ReadContentHash(op.Payload);
        if (string.IsNullOrWhiteSpace(hash)) return false;

        try
        {
            var bytes = client.PoolGetAsync(session.ProjectId!, hash!).GetAwaiter().GetResult();
            if (!RhinoGeometryBlob.TryDeserialize(bytes, out var geo, out _) || geo is null)
                return false;

            var matrix = ReadMatrix(op.Payload);
            if (matrix is not { Length: 16 })
            {
                matrix = session.TryGetObject(guid, out var st)
                    ? st.Matrix
                    : ObjectRegistry.ObservedLogicalMatrix(session, obj);
            }

            var placed = geo.Duplicate();
            placed.Transform(RhinoTransformUtil.FromMatrix(matrix));
            // Third arg: ignore modes / keep object id attributes (RhinoCommon GeometryBase overload).
            if (!doc.Objects.Replace(guid, placed, true))
                return false;

            session.SetGeomShape(op.NodeId, hash!);
            session.UpdateMatrix(guid, matrix);
            if (observeTint)
                TintObject(doc, guid);
            return true;
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO Mist: geometry.set failed for {op.NodeId} ({ex.Message})");
            return false;
        }
    }

    /// <summary>
    /// Realize a remote node that does not exist locally (pool pull + Add). If the node already exists, reshapes.
    /// </summary>
    private static bool TryApplyNodeAdd(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        MistOpDto op,
        bool observeTint)
    {
        if (string.IsNullOrWhiteSpace(op.NodeId) || string.IsNullOrEmpty(session.ProjectId))
            return false;

        if (session.TryGetGuidForNode(op.NodeId, out _))
            return TryApplyGeometry(doc, session, client, op, observeTint);

        var hash = ReadContentHash(op.Payload);
        if (string.IsNullOrWhiteSpace(hash)) return false;

        try
        {
            var bytes = client.PoolGetAsync(session.ProjectId!, hash!).GetAwaiter().GetResult();
            if (!RhinoGeometryBlob.TryDeserialize(bytes, out var geo, out var attrs) || geo is null)
                return false;

            var matrix = ReadMatrix(op.Payload) ?? TransformMatrix.Identity();
            var placed = geo.Duplicate();
            placed.Transform(RhinoTransformUtil.FromMatrix(matrix));

            var newId = AddGeometry(doc, placed, attrs);
            if (newId == Guid.Empty) return false;

            var obj = doc.Objects.FindId(newId);
            if (obj is null) return false;

            ObjectRegistry.RegisterFromSyncedMatrix(session, obj, op.NodeId, matrix, firstSeenRecordId: null);
            session.SetGeomShape(op.NodeId, hash!);
            if (observeTint)
                TintObject(doc, newId);
            return true;
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO Mist: node.add failed for {op.NodeId} ({ex.Message})");
            return false;
        }
    }

    private static Guid AddGeometry(RhinoDoc doc, GeometryBase geo, ObjectAttributes? attrs = null)
    {
        if (attrs is not null)
            return geo switch
            {
                Brep b => doc.Objects.AddBrep(b, attrs),
                Extrusion e => doc.Objects.AddExtrusion(e, attrs),
                Mesh m => doc.Objects.AddMesh(m, attrs),
                SubD d => doc.Objects.AddSubD(d, attrs),
                Curve c => doc.Objects.AddCurve(c, attrs),
                Surface s => doc.Objects.AddSurface(s, attrs),
                PointCloud pc => doc.Objects.AddPointCloud(pc, attrs),
                Point p => doc.Objects.AddPoint(p.Location, attrs),
                _ => Guid.Empty,
            };

        return geo switch
        {
            Brep b => doc.Objects.AddBrep(b),
            Extrusion e => doc.Objects.AddExtrusion(e),
            Mesh m => doc.Objects.AddMesh(m),
            SubD d => doc.Objects.AddSubD(d),
            Curve c => doc.Objects.AddCurve(c),
            Surface s => doc.Objects.AddSurface(s),
            PointCloud pc => doc.Objects.AddPointCloud(pc),
            Point p => doc.Objects.AddPoint(p.Location),
            _ => Guid.Empty,
        };
    }

    private static bool TryApplyMaterial(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        MistOpDto op,
        bool observeTint)
    {
        if (string.IsNullOrWhiteSpace(op.NodeId) || string.IsNullOrEmpty(session.ProjectId))
            return false;
        if (!session.TryGetGuidForNode(op.NodeId, out var guid)) return false;
        var obj = doc.Objects.FindId(guid);
        if (obj is null || obj.IsDeleted) return false;

        var hash = ReadContentHash(op.Payload);
        if (string.IsNullOrWhiteSpace(hash)) return false;

        try
        {
            var bytes = client.PoolGetAsync(session.ProjectId!, hash!).GetAwaiter().GetResult();
            var material = MaterialAsset.Deserialize(bytes);
            if (material is null) return false;
            if (!MaterialAsset.AssignToObject(doc, obj, material)) return false;
            session.SetMaterialFingerprint(op.NodeId, MaterialAsset.Fingerprint(obj));
            session.SetMaterialJson(op.NodeId, MaterialAsset.BlobJson(hash!, material.Name, MaterialAsset.Fingerprint(obj)));
            if (observeTint)
                TintObject(doc, guid);
            return true;
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO Mist: material.set failed for {op.NodeId} ({ex.Message})");
            return false;
        }
    }

    private static bool TryHideNode(RhinoDoc doc, DocumentSession session, string? nodeId)
    {
        if (string.IsNullOrWhiteSpace(nodeId)) return false;
        if (!session.TryGetGuidForNode(nodeId, out var guid)) return false;
        var obj = doc.Objects.FindId(guid);
        if (obj is null || obj.IsDeleted) return false;
        return doc.Objects.Hide(obj, true);
    }

    private static void TintObject(RhinoDoc doc, Guid guid)
    {
        var obj = doc.Objects.FindId(guid);
        if (obj is null) return;
        var attrs = obj.Attributes.Duplicate();
        attrs.ObjectColor = System.Drawing.Color.FromArgb(180, 120, 200, 255);
        attrs.ColorSource = ObjectColorSource.ColorFromObject;
        doc.Objects.ModifyAttributes(guid, attrs, true);
    }

    public static double[]? ReadMatrix(object? payload)
    {
        if (payload is null) return null;
        try
        {
            if (payload is JsonElement el)
                return ReadMatrixElement(el);

            var json = JsonSerializer.Serialize(payload);
            using var doc = JsonDocument.Parse(json);
            return ReadMatrixElement(doc.RootElement);
        }
        catch
        {
            return null;
        }
    }

    public static string? ReadContentHash(object? payload)
    {
        if (payload is null) return null;
        try
        {
            if (payload is JsonElement el)
                return ReadContentHashElement(el);

            var json = JsonSerializer.Serialize(payload);
            using var doc = JsonDocument.Parse(json);
            return ReadContentHashElement(doc.RootElement);
        }
        catch
        {
            return null;
        }
    }

    /// <summary>Parse content hash from a MaterialChangePayload NewValueJson literal.</summary>
    public static string? ReadContentHashFromJsonLiteral(string? jsonLiteral)
    {
        if (string.IsNullOrWhiteSpace(jsonLiteral) || jsonLiteral == "null") return null;
        try
        {
            using var doc = JsonDocument.Parse(jsonLiteral);
            return ReadContentHashElement(doc.RootElement);
        }
        catch
        {
            return null;
        }
    }

    private static string? ReadContentHashElement(JsonElement el)
    {
        if (el.ValueKind != JsonValueKind.Object) return null;
        if (el.TryGetProperty("content_hash", out var h) && h.ValueKind == JsonValueKind.String)
            return h.GetString();
        // MaterialAsset.BlobJson uses "blob" for pool address ("hash" there is a render fingerprint).
        if (el.TryGetProperty("blob", out var blob) && blob.ValueKind == JsonValueKind.String)
            return blob.GetString();
        if (el.TryGetProperty("geometry", out var geo) && geo.ValueKind == JsonValueKind.Object
            && geo.TryGetProperty("content_hash", out var nested) && nested.ValueKind == JsonValueKind.String)
            return nested.GetString();
        return null;
    }

    private static double[]? ReadMatrixElement(JsonElement el)
    {
        if (el.ValueKind == JsonValueKind.Object)
        {
            if (el.TryGetProperty("matrix", out var matrixProp))
                return ReadDoubleArray(matrixProp);
            if (el.TryGetProperty("new_transform", out var nt)
                && nt.ValueKind == JsonValueKind.Object
                && nt.TryGetProperty("matrix", out var nested))
                return ReadDoubleArray(nested);
        }
        if (el.ValueKind == JsonValueKind.Array)
            return ReadDoubleArray(el);
        return null;
    }

    private static double[]? ReadDoubleArray(JsonElement el)
    {
        if (el.ValueKind != JsonValueKind.Array || el.GetArrayLength() != 16)
            return null;
        var m = new double[16];
        var i = 0;
        foreach (var item in el.EnumerateArray())
        {
            if (item.ValueKind == JsonValueKind.Number && item.TryGetDouble(out var d))
                m[i++] = d;
            else if (item.ValueKind == JsonValueKind.String
                     && double.TryParse(item.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var p))
                m[i++] = p;
            else
                return null;
        }
        return m;
    }

    /// <summary>Build MistOps for current tracked poses (mutator publish).</summary>
    public static List<MistOpDto> CaptureSpatialOps(DocumentSession session, RhinoDoc doc, long clientClock)
    {
        var ops = new List<MistOpDto>();
        foreach (var guid in session.TrackedObjectIds.ToList())
        {
            if (!session.TryGetObject(guid, out var st)) continue;
            var obj = doc.Objects.FindId(guid);
            if (obj is null || obj.IsDeleted) continue;
            var matrix = ObjectRegistry.ObservedLogicalMatrix(session, obj);
            ops.Add(new MistOpDto
            {
                UserId = session.Actor,
                ClientClock = clientClock,
                NodeId = MistComposition.PublishNodeId(session, st.NodeId),
                Channel = "spatial.set",
                Payload = new Dictionary<string, object> { ["matrix"] = matrix },
            });
        }
        return ops;
    }

    public static MistOpDto SpatialOp(DocumentSession session, string nodeId, double[] matrix, long clientClock) =>
        new()
        {
            UserId = session.Actor,
            ClientClock = clientClock,
            NodeId = MistComposition.PublishNodeId(session, nodeId),
            Channel = "spatial.set",
            Payload = new Dictionary<string, object> { ["matrix"] = matrix },
        };

    public static MistOpDto GeometryOp(
        DocumentSession session,
        string nodeId,
        string contentHash,
        double[]? matrix,
        long clientClock)
    {
        var payload = new Dictionary<string, object> { ["content_hash"] = contentHash };
        if (matrix is { Length: 16 })
            payload["matrix"] = matrix;
        return new MistOpDto
        {
            UserId = session.Actor,
            ClientClock = clientClock,
            NodeId = MistComposition.PublishNodeId(session, nodeId),
            Channel = "geometry.set",
            Payload = payload,
        };
    }

    public static MistOpDto NodeAddOp(
        DocumentSession session,
        string nodeId,
        string contentHash,
        double[]? matrix,
        long clientClock)
    {
        var payload = new Dictionary<string, object> { ["content_hash"] = contentHash };
        if (matrix is { Length: 16 })
            payload["matrix"] = matrix;
        return new MistOpDto
        {
            UserId = session.Actor,
            ClientClock = clientClock,
            NodeId = MistComposition.PublishNodeId(session, nodeId),
            Channel = "node.add",
            Payload = payload,
        };
    }

    public static MistOpDto MaterialOp(
        DocumentSession session,
        string nodeId,
        string contentHash,
        long clientClock) =>
        new()
        {
            UserId = session.Actor,
            ClientClock = clientClock,
            NodeId = MistComposition.PublishNodeId(session, nodeId),
            Channel = "material.set",
            Payload = new Dictionary<string, object> { ["content_hash"] = contentHash },
        };

    public static MistOpDto DeleteOp(DocumentSession session, string nodeId, long clientClock) =>
        new()
        {
            UserId = session.Actor,
            ClientClock = clientClock,
            NodeId = MistComposition.PublishNodeId(session, nodeId),
            Channel = "node.delete",
            Payload = new Dictionary<string, object>(),
        };
}
