using System;
using System.Collections.Generic;
using Ooo.Client;
using Rhino;
using Rhino.DocObjects;

namespace Ooo.Rhino;

/// <summary>
/// Restore per-object appearance (including layer membership) on Seal/Moment scrub.
/// Geometry cache carries pose/mesh only; timeline pull owns layer/color/material.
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

        if (!TryResolveEntities(session, recordId, out var entities) || entities.Length == 0)
        {
            // Pull may still be warming — one sync prefetch so hover layers catch up.
            var client = OooRhinoPlugin.Instance?.Client;
            if (client is not null)
            {
                try { LandPullCache.Prefetch(client, session, recordId); }
                catch { /* best-effort */ }
                if (!TryResolveEntities(session, recordId, out entities) || entities.Length == 0)
                    return;
            }
            else return;
        }

        var applied = 0;
        foreach (var entity in entities)
        {
            if (entity is null || entity.Removed) continue;
            if (string.IsNullOrEmpty(entity.NodeId)) continue;
            if (entity.NodeId.StartsWith("layer_", StringComparison.Ordinal)) continue;
            if (!guidByNode.TryGetValue(entity.NodeId, out var id)) continue;

            var obj = doc.Objects.FindId(id);
            if (obj is null || obj.IsDeleted) continue;

            var baseline = session.GetAppearanceBaseline(entity.NodeId)
                           ?? AppearanceState.NeutralBaseline();
            if (AppearanceState.ApplyAtRecord(
                    doc, obj, entity.Appearance?.Properties, baseline, landMode: true))
                applied++;
        }

        if (applied > 0)
            OooLog.Debug(
                $"OOO scrub appearance @ {BranchService.ShortRecordId(recordId)} ({applied} objs)");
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

        // Warm may have stored under the resolved pull timeline.
        if (!string.Equals(timeline, "tl_main", StringComparison.Ordinal)
            && LandPullCache.TryGet(vaultId, recordId, "tl_main", out entities)
            && entities.Length > 0)
            return true;

        return false;
    }
}
