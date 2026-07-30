using System;
using System.Collections.Generic;
using System.Text.Json;
using Ooo.Client;
using Rhino;
using Rhino.DocObjects;

namespace Ooo.Rhino;

/// <summary>
/// Restore per-object appearance (including layer membership) on Seal/Moment scrub.
/// Geometry cache carries pose/mesh only. Prefer Core pull appearance; fall back to
/// SelfLearn ground-truth layer GUIDs so local-only Moments still scrub layers correctly.
/// </summary>
internal static class ScrubAppearance
{
    internal static void ApplyForRecord(
        RhinoDoc doc,
        DocumentSession session,
        string recordId,
        IReadOnlyDictionary<string, Guid> guidByNode)
    {
        if (doc is null
            || session is null
            || string.IsNullOrEmpty(session.ProjectId)
            || string.IsNullOrEmpty(recordId)
            || guidByNode is null
            || guidByNode.Count == 0)
            return;

        var fromPull = TryResolveEntities(session, recordId, out var entities) && entities.Length > 0;
        if (!fromPull)
        {
            var client = OooRhinoPlugin.Instance?.Client;
            if (client is not null)
            {
                try { LandPullCache.Prefetch(client, session, recordId); }
                catch { /* best-effort */ }
                fromPull = TryResolveEntities(session, recordId, out entities) && entities.Length > 0;
            }
        }

        SelfLearnService.TryGetRecordSnapshot(
            session, session.ProjectId!, recordId, out var groundTruth);

        var applied = 0;
        if (fromPull)
        {
            foreach (var entity in entities)
            {
                if (entity is null || entity.Removed) continue;
                if (string.IsNullOrEmpty(entity.NodeId)) continue;
                if (entity.NodeId.StartsWith("layer_", StringComparison.Ordinal)) continue;
                if (!guidByNode.TryGetValue(entity.NodeId, out var id)) continue;

                var obj = doc.Objects.FindId(id);
                if (obj is null || obj.IsDeleted) continue;

                var props = entity.Appearance?.Properties
                            ?? new Dictionary<string, JsonElement>(StringComparer.Ordinal);
                // Fill missing layer from local ground truth (common for local-only Moments).
                if (!HasLayerProperty(props)
                    && groundTruth?.Alive is not null
                    && groundTruth.Alive.TryGetValue(entity.NodeId, out var truth)
                    && !string.IsNullOrEmpty(truth.LayerId))
                {
                    props = new Dictionary<string, JsonElement>(props, StringComparer.Ordinal)
                    {
                        [AppearanceState.Layer] = JsonSerializer.SerializeToElement(truth.LayerId),
                    };
                }

                var baseline = session.GetAppearanceBaseline(entity.NodeId)
                               ?? AppearanceState.NeutralBaseline();
                if (AppearanceState.ApplyAtRecord(doc, obj, props, baseline, landMode: true))
                    applied++;
            }
        }
        else if (groundTruth?.Alive is { Count: > 0 })
        {
            foreach (var kvp in groundTruth.Alive)
            {
                if (string.IsNullOrEmpty(kvp.Value.LayerId)) continue;
                if (!guidByNode.TryGetValue(kvp.Key, out var id)) continue;
                var obj = doc.Objects.FindId(id);
                if (obj is null || obj.IsDeleted) continue;
                if (ApplyLayerOnly(doc, obj, kvp.Value.LayerId!))
                    applied++;
            }
        }

        if (applied > 0)
            OooLog.Debug(
                $"OOO scrub appearance @ {BranchService.ShortRecordId(recordId)} ({applied} objs"
                + (fromPull ? ", pull" : ", selflearn") + ")");
    }

    private static bool HasLayerProperty(IReadOnlyDictionary<string, JsonElement> props)
    {
        if (props is null) return false;
        if (!props.TryGetValue(AppearanceState.Layer, out var el)) return false;
        return el.ValueKind == JsonValueKind.String && !string.IsNullOrEmpty(el.GetString());
    }

    private static bool ApplyLayerOnly(RhinoDoc doc, RhinoObject obj, string layerGuidText)
    {
        if (!Guid.TryParse(layerGuidText, out var layerGuid)) return false;
        var layer = doc.Layers.FindId(layerGuid);
        if (layer is null) return false;
        if (obj.Attributes.LayerIndex == layer.Index) return false;
        var attrs = obj.Attributes.Duplicate();
        attrs.LayerIndex = layer.Index;
        return doc.Objects.ModifyAttributes(obj, attrs, quiet: true);
    }

    private static bool TryResolveEntities(
        DocumentSession session,
        string recordId,
        out SpatialEntityDto[] entities)
    {
        entities = Array.Empty<SpatialEntityDto>();
        var vaultId = session.ProjectId!;
        var timeline = session.TimelineId ?? "tl_main";
        if (LandPullCache.TryGet(vaultId, recordId, timeline, out entities) && entities.Length > 0)
            return true;

        if (!string.Equals(timeline, "tl_main", StringComparison.Ordinal)
            && LandPullCache.TryGet(vaultId, recordId, "tl_main", out entities)
            && entities.Length > 0)
            return true;

        return false;
    }
}
