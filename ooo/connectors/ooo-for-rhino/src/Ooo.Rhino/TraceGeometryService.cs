using System;
using System.Collections.Generic;
using System.Linq;
using Ooo.Client;
using Rhino;
using Rhino.DocObjects;
using Rhino.Geometry;

namespace Ooo.Rhino;

/// <summary>
/// Trace Phase B: pool-first dim ghosts and Carry forward bake into Working chronicle.
/// </summary>
public static class TraceGeometryService
{
    private const string DimLayerName = "OOO_TRACE_DIM";

    public static void RebuildDimGhosts(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        TraceStackDto stack)
    {
        if (string.IsNullOrEmpty(session.ProjectId)) return;

        session.SuppressCapture = true;
        try
        {
            ClearAllGhosts(doc, session);
            if (!stack.Pages.Any(p => p.Dimmed && p.Visible)) return;

            var layerIndex = EnsureDimLayer(doc);
            foreach (var page in stack.Pages)
            {
                if (!page.Dimmed || !page.Visible) continue;
                if (page.CarriedForward) continue;
                if (string.Equals(page.Source?.Kind, "blank", StringComparison.OrdinalIgnoreCase))
                    continue;

                var entities = ResolveEntities(client, session, page.Source);
                var opacity = page.DisplayOpacity > 0 ? page.DisplayOpacity : 0.35f;
                foreach (var entity in entities)
                {
                    if (entity.Removed) continue;
                    if (MaterialCaptureService.TryParseLayerNode(entity.NodeId, out _)) continue;
                    if (entity.Transform.Matrix is not { Length: 16 }) continue;
                    AddGhostFromEntity(doc, session, client, page.PageId, entity, layerIndex, opacity);
                }
            }

            doc.Views.Redraw();
        }
        finally
        {
            session.SuppressCapture = false;
        }
    }

    /// <summary>
    /// Bake dim page ghosts into Working ink: new creates in chronicle (pool hashes only in payload).
    /// </summary>
    public static int BakeCarryForward(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string fromPageId)
    {
        if (string.IsNullOrEmpty(session.ProjectId)) return 0;

        var ghosts = session.TraceGhosts
            .Where(g => string.Equals(g.PageId, fromPageId, StringComparison.Ordinal))
            .ToList();
        if (ghosts.Count == 0)
        {
            // No ghosts yet (blank page or rebuild skipped): try direct source entities.
            return BakeFromSourceEntities(doc, session, client, fromPageId);
        }

        session.SuppressCapture = true;
        var undo = doc.BeginUndoRecord("OOO Trace carry");
        try
        {
            var creates = new List<RecordBuilder.SpatialCreatePayload>();
            var createdGuids = new List<Guid>();
            var labels = new List<string>();
            var projectId = session.ProjectId!;

            foreach (var ghost in ghosts)
            {
                var obj = doc.Objects.FindId(ghost.ObjectId);
                if (obj is null || obj.IsDeleted || obj.Geometry is null) continue;

                var resolved = client
                    .ResolveNodeAsync(projectId, RecordBuilder.NativeRef(obj.Id))
                    .GetAwaiter()
                    .GetResult();
                if (string.IsNullOrEmpty(resolved.NodeId)) continue;

                var matrix = ghost.Matrix.Length == 16
                    ? ghost.Matrix
                    : ObjectRegistry.ObservedLogicalMatrix(session, obj);

                var geometryRef = GeometryRefFromHash(
                    client, projectId, ghost.ContentHash, obj, matrix, doc.ModelAbsoluteTolerance);

                creates.Add(new RecordBuilder.SpatialCreatePayload(
                    resolved.NodeId,
                    ghost.Kind,
                    ghost.GeometricClass,
                    matrix,
                    geometryRef));

                // Reparent ghost object into working document tracking (new guid mapping).
                var workingId = obj.Id;
                ObjectRegistry.RegisterFromDocumentPose(session, obj, resolved.NodeId, null);
                CaptureService.SeedGeometryShape(doc, session, client, obj, resolved.NodeId);
                MaterialCaptureService.SeedFingerprint(session, obj, resolved.NodeId);

                // Move off dim layer, full ink.
                var attrs = obj.Attributes.Duplicate();
                attrs.LayerIndex = doc.Layers.CurrentLayerIndex;
                attrs.ObjectColor = System.Drawing.Color.Empty;
                attrs.ColorSource = ObjectColorSource.ColorFromLayer;
                doc.Objects.ModifyAttributes(workingId, attrs, true);

                createdGuids.Add(workingId);
                labels.Add($"Trace carry: {ghost.SourceNodeId}");
            }

            if (creates.Count == 0) return 0;

            var head = session.TimelineHead ?? session.SyncedRecordId ?? "";
            var recordId = RecordBuilder.MintRecordId();
            var label = creates.Count == 1
                ? "Trace carry forward (1)"
                : $"Trace carry forward ({creates.Count})";
            var payload = RecordBuilder.SpatialBatch(
                projectId,
                recordId,
                head,
                Array.Empty<RecordBuilder.SpatialMovePayload>(),
                creates,
                Array.Empty<string>(),
                Array.Empty<RecordBuilder.MaterialChangePayload>(),
                label,
                session.Actor,
                timeline: session.TimelineId);

            var target = BranchService.ResolveWriteTarget(session, client);
            if (target is null) return 0;

            var resp = client.SubmitRecordAsync(projectId, payload).GetAwaiter().GetResult();
            PastEditFinalize.Apply(doc, session, client, target, resp.TimelineHead, label);

            session.TraceGhosts.RemoveAll(g => string.Equals(g.PageId, fromPageId, StringComparison.Ordinal));

            EsiPlatformClient.EmitFireAndForget("trace.carry", new Dictionary<string, object>
            {
                ["page_id"] = fromPageId,
                ["created"] = creates.Count,
            });

            RhinoApp.WriteLine(
                $"OOO TraceCarry: baked {creates.Count} object(s) into Working (pool refs, no mesh in event).");
            doc.Views.Redraw();
            return creates.Count;
        }
        finally
        {
            if (undo > 0) doc.EndUndoRecord(undo);
            session.SuppressCapture = false;
        }
    }

    private static int BakeFromSourceEntities(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string fromPageId)
    {
        // Fallback when ghosts were not built (e.g. Compare-only session): realize from stack page source.
        return 0;
    }

    public static void ClearDimGhosts(RhinoDoc doc, DocumentSession session) =>
        ClearAllGhosts(doc, session);

    private static void ClearAllGhosts(RhinoDoc doc, DocumentSession session)
    {
        foreach (var ghost in session.TraceGhosts.ToList())
        {
            try
            {
                doc.Objects.Delete(ghost.ObjectId, true);
            }
            catch
            {
                // best effort
            }
        }
        session.ClearTraceGhosts();
    }

    private static int EnsureDimLayer(RhinoDoc doc)
    {
        var existing = doc.Layers.FindName(DimLayerName);
        if (existing is not null) return existing.Index;

        var layer = new Layer
        {
            Name = DimLayerName,
            Color = System.Drawing.Color.FromArgb(160, 140, 180, 220),
        };
        return doc.Layers.Add(layer);
    }

    private static void AddGhostFromEntity(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string pageId,
        SpatialEntityDto entity,
        int layerIndex,
        float opacity)
    {
        var hash = entity.GeometryContentHash;
        if (string.IsNullOrWhiteSpace(hash) || string.IsNullOrEmpty(session.ProjectId)) return;

        if (session.TryGetGuidForNode(entity.NodeId, out _)
            && session.TryGetGeomShape(entity.NodeId, out var workingHash)
            && string.Equals(workingHash, hash, StringComparison.Ordinal))
            return;

        try
        {
            var bytes = client.PoolGetAsync(session.ProjectId!, hash).GetAwaiter().GetResult();
            if (!RhinoGeometryBlob.TryDeserialize(bytes, out var geo, out var poolAttrs) || geo is null)
                return;

            var matrix = entity.Transform.Matrix!;
            var placed = geo.Duplicate();
            placed.Transform(RhinoTransformUtil.FromMatrix(matrix));

            var attrs = poolAttrs?.Duplicate() ?? new ObjectAttributes();
            attrs.LayerIndex = layerIndex;
            attrs.Name = $"trace:{pageId}:{entity.NodeId}";
            ApplyDimTint(attrs, opacity);

            var newId = AddGeometry(doc, placed, attrs);
            if (newId == Guid.Empty) return;

            session.TraceGhosts.Add(new TraceGhostEntry
            {
                ObjectId = newId,
                PageId = pageId,
                SourceNodeId = entity.NodeId,
                ContentHash = hash,
                Matrix = (double[])matrix.Clone(),
                Kind = string.IsNullOrWhiteSpace(entity.Kind) ? KindForGeometry(geo) : entity.Kind,
                GeometricClass = GeometricClassForGeometry(geo),
            });
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO Trace ghost skip [{entity.NodeId}]: {ex.Message}");
        }
    }

    private static SpatialEntityDto[] ResolveEntities(
        OooHttpClient client,
        DocumentSession session,
        TraceLookingSourceDto? source)
    {
        if (source is null || string.IsNullOrEmpty(session.ProjectId))
            return Array.Empty<SpatialEntityDto>();

        var kind = (source.Kind ?? "blank").Trim().ToLowerInvariant();
        try
        {
            if (kind == "blank") return Array.Empty<SpatialEntityDto>();

            if (kind == "record" && !string.IsNullOrWhiteSpace(source.RecordId))
            {
                return BranchLand.EntitiesForLand(
                    client, session, source.RecordId!.Trim(), out _);
            }

            if (kind == "seal" && !string.IsNullOrWhiteSpace(source.SealId))
            {
                var sealId = source.SealId!.Trim();
                if (SealStore.TryGet(session.ProjectId!, sealId, out var seal))
                    return BranchLand.EntitiesForLand(
                        client, session, seal.RecordId, out _);
                return BranchLand.EntitiesForLand(client, session, sealId, out _);
            }

            if (kind == "sheet_tip")
            {
                var head = session.TimelineHead ?? session.LandedRecordId ?? session.ViewingRecordId;
                if (string.IsNullOrEmpty(head)) return Array.Empty<SpatialEntityDto>();
                return BranchLand.EntitiesForLand(client, session, head, out _);
            }

            if (kind == "hashes" && source.ContentHashes is { Length: > 0 })
            {
                var list = new List<SpatialEntityDto>();
                var i = 0;
                foreach (var hash in source.ContentHashes)
                {
                    if (string.IsNullOrWhiteSpace(hash)) continue;
                    list.Add(new SpatialEntityDto
                    {
                        NodeId = $"trace_hash_{i++}",
                        Kind = "brep",
                        Transform = new TransformDto { Matrix = TransformMatrix.Identity() },
                        Geometry = new GeometrySourceDto
                        {
                            Type = "ref",
                            Ref = new GeometryRefDto
                            {
                                ContentHash = hash.Trim(),
                                Format = RhinoGeometryBlob.Format,
                            },
                        },
                    });
                }
                return list.ToArray();
            }
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO Trace resolve source failed ({kind}): {ex.Message}");
        }

        return Array.Empty<SpatialEntityDto>();
    }

    private static RecordBuilder.GeometryRefPayload? GeometryRefFromHash(
        OooHttpClient client,
        string projectId,
        string? hash,
        RhinoObject obj,
        double[] matrix,
        double tolerance)
    {
        if (!string.IsNullOrWhiteSpace(hash))
        {
            try
            {
                var bytes = client.PoolGetAsync(projectId, hash).GetAwaiter().GetResult();
                if (bytes is { Length: > 0 }
                    && RhinoGeometryBlob.TryDeserialize(bytes, out var geo, out _) && geo is not null)
                {
                    var box = geo.GetBoundingBox(true);
                    var min = box.IsValid ? new[] { box.Min.X, box.Min.Y, box.Min.Z } : new[] { 0.0, 0.0, 0.0 };
                    var max = box.IsValid ? new[] { box.Max.X, box.Max.Y, box.Max.Z } : new[] { 0.0, 0.0, 0.0 };
                    return new RecordBuilder.GeometryRefPayload(
                        hash, RhinoGeometryBlob.Format, bytes.Length, min, max, tolerance);
                }
            }
            catch
            {
                // fall through to persist from viewport object
            }
        }

        return PersistFromObject(client, projectId, obj, matrix, tolerance);
    }

    private static RecordBuilder.GeometryRefPayload? PersistFromObject(
        OooHttpClient client,
        string projectId,
        RhinoObject obj,
        double[] matrix,
        double tolerance)
    {
        try
        {
            var genesisGeo = obj.Geometry!.Duplicate();
            if (RhinoTransformUtil.FromMatrix(matrix).TryGetInverse(out var inv))
                genesisGeo.Transform(inv);

            var bytes = RhinoGeometryBlob.Serialize(genesisGeo, AppearanceState.ForGeometryPool(obj.Attributes));
            if (bytes is null || bytes.Length == 0) return null;

            var (hash, _) = OooHttpClient.PoolAddress(bytes);
            client.PoolPutAsync(projectId, bytes).GetAwaiter().GetResult();

            var box = genesisGeo.GetBoundingBox(true);
            var min = box.IsValid ? new[] { box.Min.X, box.Min.Y, box.Min.Z } : new[] { 0.0, 0.0, 0.0 };
            var max = box.IsValid ? new[] { box.Max.X, box.Max.Y, box.Max.Z } : new[] { 0.0, 0.0, 0.0 };
            return new RecordBuilder.GeometryRefPayload(
                hash, RhinoGeometryBlob.Format, bytes.Length, min, max, tolerance);
        }
        catch
        {
            return null;
        }
    }

    private static void ApplyDimTint(ObjectAttributes attrs, float opacity)
    {
        var clamped = Math.Max(0.05, Math.Min(1.0, opacity));
        var a = (int)(clamped * 255);
        attrs.ObjectColor = System.Drawing.Color.FromArgb(a, 140, 180, 220);
        attrs.ColorSource = ObjectColorSource.ColorFromObject;
    }

    private static Guid AddGeometry(RhinoDoc doc, GeometryBase geo, ObjectAttributes attrs)
    {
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
    }

    private static string KindForGeometry(GeometryBase geo) => geo switch
    {
        Brep => "brep",
        Extrusion => "extrusion",
        Mesh => "mesh",
        SubD => "subd",
        Curve => "curve",
        Surface => "surface",
        Point => "point",
        PointCloud => "pointcloud",
        _ => "brep",
    };

    private static string GeometricClassForGeometry(GeometryBase geo) => geo switch
    {
        Curve => "curve",
        Point or PointCloud => "point",
        _ => "solid",
    };
}
