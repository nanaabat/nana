using System;
using System.Collections.Generic;
using System.Linq;
using Ooo.Client;
using Rhino;
using Rhino.DocObjects;
using Rhino.Render;

namespace Ooo.Rhino;

/// <summary>
/// MVP 1C / 1C+ — observation-driven APPEARANCE memory.
///
/// Standing principle (applies to any future change too): OOO captures the *net change to the document*,
/// never the command that caused it. Appearance edits — object color, color/material source, layer
/// membership, render material (Rhino PBR / V-Ray / Enscape), and layer color/material — mostly happen
/// through panels and the layer table, NOT through commands, so there is no command boundary to hook.
/// We therefore listen to the document's change events (attributes modified, render content edited,
/// material assignment changed, layer table modified), debounce them onto the idle loop, and reconcile by
/// diffing each object's/layer's *observed* state against the last recorded state. Anything that changed —
/// even from an operation OOO has never seen — is recorded by its result. When a brand-new kind of change
/// shows up, the fix is to widen what we OBSERVE, not to special-case a command.
/// </summary>
public static class MaterialCaptureService
{
    private static bool _hooked;
    private static bool _reconcileScheduled;

    public static void Initialize()
    {
        if (_hooked) return;
        RenderContent.ContentChanged += OnContentChanged;
        RhinoDoc.RenderMaterialsTableEvent += OnRenderMaterialsTable;
        RhinoDoc.ModifyObjectAttributes += OnModifyObjectAttributes;
        RhinoDoc.LayerTableEvent += OnLayerTable;
        RhinoDoc.ReplaceRhinoObject += OnReplaceObject;
        _hooked = true;
    }

    public static void Shutdown()
    {
        if (!_hooked) return;
        RenderContent.ContentChanged -= OnContentChanged;
        RhinoDoc.RenderMaterialsTableEvent -= OnRenderMaterialsTable;
        RhinoDoc.ModifyObjectAttributes -= OnModifyObjectAttributes;
        RhinoDoc.LayerTableEvent -= OnLayerTable;
        RhinoDoc.ReplaceRhinoObject -= OnReplaceObject;
        _hooked = false;
    }

    private static void OnContentChanged(object? sender, RenderContentChangedEventArgs e) => ScheduleReconcile();
    private static void OnRenderMaterialsTable(object? sender, RhinoDoc.RenderContentTableEventArgs e) => ScheduleReconcile();
    private static void OnLayerTable(object? sender, global::Rhino.DocObjects.Tables.LayerTableEventArgs e) => ScheduleReconcile();

    /// <summary>
    /// Any object whose geometry was REPLACED (control-point edit, Fillet, an unrecognized op, panel/drag)
    /// is flagged for the reconcile, which decides reshape-vs-move by comparing the identity-pose shape.
    /// Guarded so Land's own geometry replacement and capture-suspended states never feed back.
    /// </summary>
    private static void OnReplaceObject(object? sender, RhinoReplaceObjectEventArgs e)
    {
        var doc = e.Document ?? RhinoDoc.ActiveDoc;
        if (doc is null) return;
        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (session.SuppressCapture || session.MaterialCaptureSuspended) return;
        var durableId = e.OldRhinoObject is GripObject grip ? grip.OwnerId : e.ObjectId;
        if (durableId == Guid.Empty) return;
        if (!session.TryGetObject(durableId, out var st) || string.IsNullOrEmpty(st.NodeId)) return;
        session.ReshapeWatch.Add(durableId);
        if (session.CommandCaptureDepth > 0) return;
        ScheduleReconcile();
    }

    private static void OnModifyObjectAttributes(object? sender, RhinoModifyObjectAttributesEventArgs e)
    {
        var doc = e.Document ?? RhinoDoc.ActiveDoc;
        if (doc is null) return;
        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        // Seal/Moment scrub parks Working + restores layers via ModifyAttributes — never capture that.
        if (session.SuppressCapture || session.MaterialCaptureSuspended || session.HistoryPreviewActive)
            return;
        if (e.RhinoObject is not null
            && (!CaptureService.IsDurableHistoryObject(e.RhinoObject)
                || SealGeometryCache.IsCacheObject(e.RhinoObject)))
            return;
        // Selection toggles also raise this event with no real change — reconcile ignores no-ops.
        ScheduleReconcile();
    }

    /// <summary>Debounce: coalesce a burst of change events into a single reconcile on the next idle tick.</summary>
    private static void ScheduleReconcile()
    {
        if (_reconcileScheduled) return;
        var doc = RhinoDoc.ActiveDoc;
        if (doc is not null)
        {
            var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
            if (session.CommandCaptureDepth > 0) return;
            if (session.SuppressCapture || session.MaterialCaptureSuspended || session.HistoryPreviewActive)
                return;
        }
        _reconcileScheduled = true;
        RhinoApp.Idle += ReconcileOnIdle;
    }

    private static void ReconcileOnIdle(object? sender, EventArgs e)
    {
        RhinoApp.Idle -= ReconcileOnIdle;
        _reconcileScheduled = false;
        try
        {
            ReconcileActiveDocument();
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO appearance reconcile error: {ex.Message}");
        }
    }

    private static void ReconcileActiveDocument()
    {
        var doc = RhinoDoc.ActiveDoc;
        if (doc is null) return;

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(session.ProjectId) || session.SuppressCapture || session.MaterialCaptureSuspended)
            return;
        if (CaptureService.HasPendingPastEdit)
            return;

        var client = OooRhinoPlugin.Instance.Client;
        if (client is null || string.IsNullOrEmpty(session.TimelineHead)) return;

        // HARD LOCK: never idle-capture while History preview / Seal·Moment scrub is active.
        // Clearing sticky here used to "unlock" scrub and record Appearance/Undo/Recovered moments
        // from attribute swaps. Tip capture resumes only after explicit tip resume or a real edit
        // path that clears HistoryPreviewActive.
        if (session.HistoryPreviewActive)
            return;
        if (!string.IsNullOrEmpty(session.ViewingRecordId)
            && !string.IsNullOrEmpty(session.TimelineHead)
            && !string.Equals(session.ViewingRecordId, session.TimelineHead, StringComparison.Ordinal))
            return;

        var materials = new List<RecordBuilder.MaterialChangePayload>();
        var labels = new List<string>();
        var tracked = session.TrackedObjectIds.ToList();

        CollectAppearanceChanges(doc, session, tracked, materials, labels);
        CollectRenderMaterialChanges(doc, session, client, tracked, materials, labels);
        CollectLayerChanges(doc, session, client, tracked, materials, labels);

        // Drift recovery: flush any geometry reshapes Rhino flagged via ReplaceRhinoObject (any cause).
        var modifies = new List<RecordBuilder.GeometryModifyPayload>();
        if (session.ReshapeWatch.Count > 0)
        {
            var watch = session.ReshapeWatch.ToList();
            session.ReshapeWatch.Clear();
            CaptureService.CollectReshapes(doc, session, client, watch, modifies, labels);
            if (modifies.Count > 0)
                LearningJournal.RecordReshape(session.ActiveCommandName, modifies.Count);
        }

        if (materials.Count == 0 && modifies.Count == 0) return;

        var target = BranchService.ResolveWriteTarget(session, client);
        if (target is null)
        {
            RhinoApp.WriteLine("OOO: change not recorded (branch cancelled).");
            return;
        }
        session.TimelineId = target.Timeline;

        var projectId = session.ProjectId!;
        var recordId = RecordBuilder.MintLocalRecordId();
        var count = materials.Count + modifies.Count;
        var baseLabel = labels.Count == 1 ? $"Appearance: {labels[0]}" : $"Appearance ({count} items)";
        if (modifies.Count > 0 && materials.Count == 0)
            baseLabel = modifies.Count == 1 ? $"Reshape: {labels.FirstOrDefault() ?? "object"}" : $"Reshape ({modifies.Count})";

        var observedOnly = string.IsNullOrWhiteSpace(session.ActiveCommandName);
        var label = UnfamiliarEdit.DecorateLabel(baseLabel, session.ActiveCommandName, reshapeOrIdleObserved: modifies.Count > 0 || observedOnly);
        var payload = RecordBuilder.SpatialBatch(
            projectId, recordId, target.Predecessor,
            Array.Empty<RecordBuilder.SpatialMovePayload>(),
            Array.Empty<RecordBuilder.SpatialCreatePayload>(),
            Array.Empty<string>(),
            materials,
            label, session.Actor,
            timeline: target.Timeline,
            geometryModifies: modifies);

        var submit = OfflineRecordSubmit.TrySubmit(client, session, projectId, recordId, payload, label);
        if (!submit.Queued)
            PastEditFinalize.Apply(doc, session, client, target, submit.TimelineHead, label);
        OooLog.Debug(
            submit.Queued
                ? $"OOO: queued {count} change(s) locally - {CaptureJournal.StatusLine(projectId)}"
                : $"OOO: recorded {count} change(s) - head {session.TimelineHead}");

        if (!submit.Queued
            && session.MistLiveIsMutator
            && !string.IsNullOrEmpty(session.MistLiveSessionId))
        {
            var mistMsg = MistCollabService.AutoPublishAfterAppearance(client, session, materials, modifies);
            if (!string.IsNullOrEmpty(mistMsg))
                OooLog.Debug($"OOO Mist: {mistMsg}");
        }

        if (!submit.Queued)
            PostRecordWorkService.Schedule(doc, session, client, recordId, label);
        else
            PostRecordWorkService.ScheduleAfterQueuedCapture(doc, session, client, recordId);
    }

    /// <summary>
    /// MVP 1C — record how new objects looked at birth (display color, sources, render material).
    /// Geometry pool blobs intentionally strip appearance; without this, Land before any later recolor
    /// would revert to ByLayer defaults instead of the create-time look.
    /// </summary>
    public static void CollectInitialAppearanceForCreates(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        IReadOnlyList<RecordBuilder.SpatialCreatePayload> creates,
        IReadOnlyList<Guid> createdGuids,
        List<RecordBuilder.MaterialChangePayload> materials,
        List<string> labels)
    {
        if (creates.Count == 0 || createdGuids.Count == 0) return;
        var projectId = session.ProjectId!;

        var count = Math.Min(creates.Count, createdGuids.Count);
        for (var i = 0; i < count; i++)
        {
            var id = createdGuids[i];
            var node = creates[i].NodeId;
            if (string.IsNullOrEmpty(node)) continue;

            var obj = doc.Objects.FindId(id);
            if (obj is null || obj.IsDeleted) continue;

            var baseline = AppearanceState.PreAppearanceBaseline(doc, obj);
            // Birth layer must land on the timeline even when it matches the object's current layer
            // (PreAppearanceBaseline includes that layer, so Diff would otherwise skip it).
            baseline.Remove(AppearanceState.Layer);
            var now = AppearanceState.Snapshot(obj);
            var emitted = false;

            foreach (var change in AppearanceState.Diff(node, baseline, now))
            {
                materials.Add(change);
                emitted = true;
            }

            var fingerprint = MaterialAsset.Fingerprint(obj);
            if (fingerprint != 0)
            {
                var rm = obj.RenderMaterial;
                if (rm is not null)
                {
                    var bytes = MaterialAsset.Serialize(rm);
                    if (bytes is { Length: > 0 })
                    {
                        var contentHash = CorePoolUpload.PutLocalAndUploadAsync(client, projectId, bytes);
                        var newJson = MaterialAsset.BlobJson(contentHash, rm.Name, fingerprint);
                        materials.Add(new RecordBuilder.MaterialChangePayload(node, "material", "null", newJson));
                        session.SetMaterialFingerprint(node, fingerprint);
                        session.SetMaterialJson(node, newJson);
                        emitted = true;
                    }
                }
            }

            if (emitted)
                labels.Add(obj.Name is { Length: > 0 } n ? n : "object");

            session.SetAppearanceSnapshot(node, now);
            session.EnsureAppearanceBaseline(node, baseline);
        }
    }

    /// <summary>
    /// Object attribute appearance (display color, color source, material source, LAYER membership). Diffs
    /// each tracked object's observed snapshot against the last recorded one. First observation only seeds
    /// the baseline (no record) so opening a populated file does not flood the timeline.
    /// </summary>
    public static void CollectAppearanceChanges(
        RhinoDoc doc,
        DocumentSession session,
        IEnumerable<Guid> candidates,
        List<RecordBuilder.MaterialChangePayload> materials,
        List<string> labels)
    {
        foreach (var id in candidates.Distinct())
        {
            var obj = doc.Objects.FindId(id);
            if (obj is null || obj.IsDeleted) continue;
            if (!session.TryGetObject(id, out var state) || string.IsNullOrEmpty(state.NodeId)) continue;

            var node = state.NodeId;
            var now = AppearanceState.Snapshot(obj);
            var prev = session.GetAppearanceSnapshot(node);

            if (prev is null)
            {
                session.SetAppearanceSnapshot(node, now); // seed baseline, do not emit
                continue;
            }

            var emitted = false;
            foreach (var kvp in now)
            {
                var oldJson = prev.TryGetValue(kvp.Key, out var o) ? o : "null";
                if (string.Equals(oldJson, kvp.Value, StringComparison.Ordinal)) continue;
                materials.Add(new RecordBuilder.MaterialChangePayload(node, kvp.Key, oldJson, kvp.Value));
                emitted = true;
            }

            // MEMORY #7: emit removals for user-text keys that disappeared.
            foreach (var kvp in prev)
            {
                if (!kvp.Key.StartsWith(AppearanceState.UserTextPrefix, StringComparison.Ordinal))
                    continue;
                if (now.ContainsKey(kvp.Key)) continue;
                materials.Add(new RecordBuilder.MaterialChangePayload(node, kvp.Key, kvp.Value, "null"));
                emitted = true;
            }

            if (emitted)
                labels.Add(obj.Name is { Length: > 0 } n ? n : "object");
            session.SetAppearanceSnapshot(node, now);
        }
    }

    /// <summary>
    /// Render material (1C+): when an object's cheap <see cref="MaterialAsset.Fingerprint"/> changes, serialize
    /// the full material (textures embedded) to the pool and append a material delta. First observation seeds.
    /// </summary>
    public static void CollectRenderMaterialChanges(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        IEnumerable<Guid> candidates,
        List<RecordBuilder.MaterialChangePayload> materials,
        List<string> labels)
    {
        var projectId = session.ProjectId!;

        foreach (var id in candidates.Distinct())
        {
            var obj = doc.Objects.FindId(id);
            if (obj is null || obj.IsDeleted) continue;
            if (!session.TryGetObject(id, out var state) || string.IsNullOrEmpty(state.NodeId)) continue;

            var node = state.NodeId;
            var fingerprint = MaterialAsset.Fingerprint(obj);
            var seen = session.TryGetMaterialFingerprint(node, out var previous);
            if (seen && previous == fingerprint) continue;

            if (!seen)
            {
                session.SetMaterialFingerprint(node, fingerprint); // baseline only
                continue;
            }

            string newJson;
            var rm = obj.RenderMaterial;
            if (rm is null)
            {
                newJson = "null";
            }
            else
            {
                var bytes = MaterialAsset.Serialize(rm);
                if (bytes is null || bytes.Length == 0)
                {
                    session.SetMaterialFingerprint(node, fingerprint);
                    continue;
                }
                var contentHash = CorePoolUpload.PutLocalAndUploadAsync(client, projectId, bytes);
                newJson = MaterialAsset.BlobJson(contentHash, rm.Name, fingerprint);
            }

            var oldJson = session.GetMaterialJson(node) ?? "null";
            materials.Add(new RecordBuilder.MaterialChangePayload(node, "material", oldJson, newJson));
            labels.Add(obj.Name is { Length: > 0 } n ? n : (rm?.Name ?? "material"));
            session.SetMaterialFingerprint(node, fingerprint);
            session.SetMaterialJson(node, newJson);
        }
    }

    /// <summary>
    /// Layer definitions (1C+ layer memory): each layer's display color + render material (e.g. Emission),
    /// captured ONCE per layer and shared by every ByLayer object via its layer membership. Stored on a
    /// stable layer node (<c>layer_&lt;guid&gt;</c>). Only layers referenced by tracked objects are scanned.
    /// </summary>
    public static void CollectLayerChanges(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        IEnumerable<Guid> candidates,
        List<RecordBuilder.MaterialChangePayload> materials,
        List<string> labels)
    {
        var projectId = session.ProjectId!;

        // Layers referenced by tracked objects (the ones whose appearance can affect our memory).
        var layerIds = new HashSet<Guid>();
        foreach (var id in candidates.Distinct())
        {
            var obj = doc.Objects.FindId(id);
            if (obj is null || obj.IsDeleted) continue;
            var li = obj.Attributes.LayerIndex;
            if (li >= 0 && li < doc.Layers.Count) layerIds.Add(doc.Layers[li].Id);
        }

        foreach (var layerId in layerIds)
        {
            var layer = doc.Layers.FindId(layerId);
            if (layer is null) continue;

            var colorHex = ToHex(layer.Color);
            var rm = layer.RenderMaterial;
            var matFp = rm?.RenderHash ?? 0UL;
            var fingerprint = $"{colorHex}|{matFp}";

            var seen = session.TryGetLayerFingerprint(layerId, out var previous);
            if (seen && previous == fingerprint) continue;

            if (!seen)
            {
                session.SetLayerFingerprint(layerId, fingerprint); // baseline only
                continue;
            }

            var layerNode = LayerNodeId(layerId);
            var oldJson = session.GetLayerJson(layerId) ?? "null";

            materials.Add(new RecordBuilder.MaterialChangePayload(
                layerNode, AppearanceState.Color, oldJson, JsonStr(colorHex)));

            if (rm is not null)
            {
                var bytes = MaterialAsset.Serialize(rm);
                if (bytes is { Length: > 0 })
                {
                    var contentHash = CorePoolUpload.PutLocalAndUploadAsync(client, projectId, bytes);
                    materials.Add(new RecordBuilder.MaterialChangePayload(
                        layerNode, "material", "null", MaterialAsset.BlobJson(contentHash, rm.Name, matFp)));
                }
            }
            else
            {
                materials.Add(new RecordBuilder.MaterialChangePayload(layerNode, "material", "null", "null"));
            }

            labels.Add($"layer {layer.Name}");
            session.SetLayerFingerprint(layerId, fingerprint);
            session.SetLayerJson(layerId, JsonStr(colorHex));
        }
    }

    /// <summary>Seed the baseline appearance + material fingerprint for an object without emitting a record.</summary>
    public static void SeedFingerprint(DocumentSession session, RhinoObject obj, string nodeId)
    {
        if (string.IsNullOrEmpty(nodeId)) return;
        var snap = AppearanceState.Snapshot(obj);
        session.SetAppearanceSnapshot(nodeId, snap);
        if (session.GetAppearanceBaseline(nodeId) is null)
            session.EnsureAppearanceBaseline(nodeId, AppearanceState.PreAppearanceBaseline(obj.Document!, obj));
        session.SetMaterialFingerprint(nodeId, MaterialAsset.Fingerprint(obj));

        var li = obj.Attributes.LayerIndex;
        var doc = obj.Document;
        if (doc is not null && li >= 0 && li < doc.Layers.Count)
        {
            var layer = doc.Layers[li];
            var fp = $"{ToHex(layer.Color)}|{layer.RenderMaterial?.RenderHash ?? 0UL}";
            session.SetLayerFingerprint(layer.Id, fp);
            if (session.GetLayerJson(layer.Id) is null)
                session.SetLayerJson(layer.Id, JsonStr(ToHex(layer.Color)));
        }
    }

    /// <summary>Stable OOO node id for a Rhino layer (so layer state time-travels like any other entity).</summary>
    public static string LayerNodeId(Guid layerId) => $"layer_{layerId:N}";

    /// <summary>If a node id refers to a layer, return its layer GUID.</summary>
    public static bool TryParseLayerNode(string nodeId, out Guid layerId)
    {
        layerId = Guid.Empty;
        if (nodeId is null || !nodeId.StartsWith("layer_", StringComparison.Ordinal)) return false;
        return Guid.TryParseExact(nodeId.Substring("layer_".Length), "N", out layerId);
    }

    /// <summary>
    /// Overwrite session appearance baselines from the Core configuration at a record (saved sync / genesis).
    /// Avoids seeding baselines from the live document when it carries a later Land preview state.
    /// </summary>
    public static void SeedBaselinesFromRecord(
        DocumentSession session,
        OooHttpClient client,
        string projectId,
        string timelineId,
        string recordId)
    {
        if (string.IsNullOrEmpty(recordId)) return;

        try
        {
            var pull = client
                .PullConfigurationAsync(projectId, recordId, "rhino", timelineId)
                .GetAwaiter()
                .GetResult();

            foreach (var entity in pull.Configuration.Entities)
            {
                if (entity.Removed) continue;
                if (TryParseLayerNode(entity.NodeId, out _)) continue;
                if (entity.Transform.Matrix is not { Length: 16 }) continue;

                session.EnsureAppearanceBaseline(
                    entity.NodeId,
                    AppearanceState.BaselineFromConfig(entity.Appearance.Properties));
            }
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO: appearance baseline seed from record failed ({ex.Message}).");
        }
    }

    private static string ToHex(System.Drawing.Color c) => $"#{c.R:X2}{c.G:X2}{c.B:X2}";
    private static string JsonStr(string s) => System.Text.Json.JsonSerializer.Serialize(s);
}
