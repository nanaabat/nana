using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;
using Ooo.Client;
using Rhino;
using Rhino.DocObjects;

namespace Ooo.Rhino;

/// <summary>
/// On-the-job learning: after each capture, store what the viewport actually looked like (ground
/// truth). Explicit Land merges that snapshot when Core replay is wrong — never auto-rebuilds mid-edit.
/// Tip-lock: Idle must never stamp today's screen onto an older moment. Land may ignore a suspect
/// Idle photo and still rebuild from capture-time note + pool pieces.
/// </summary>
internal static class SelfLearnService
{
    private const string StoreFile = "record-ground-truth.json";
    private static readonly object StoreGate = new();

    internal const string TipLockRule =
        "Idle ground truth may only photograph a moment while the Working tip is that moment. "
        + "Never overwrite an older moment with a later viewport. Land ignores suspect Idle photos "
        + "and does not require Idle success when capture-time pool refs exist.";

    internal sealed class NodeSnapshot
    {
        [JsonPropertyName("node_id")] public string NodeId { get; set; } = "";
        [JsonPropertyName("kind")] public string Kind { get; set; } = "";
        [JsonPropertyName("class")] public string GeometricClass { get; set; } = "curve";
        [JsonPropertyName("matrix")] public double[] Matrix { get; set; } = Array.Empty<double>();
        [JsonPropertyName("content_hash")] public string ContentHash { get; set; } = "";
        [JsonPropertyName("format")] public string Format { get; set; } = RhinoGeometryBlob.Format;
        [JsonPropertyName("byte_length")] public long ByteLength { get; set; }
        [JsonPropertyName("bounds_min")] public double[] BoundsMin { get; set; } = Array.Empty<double>();
        [JsonPropertyName("bounds_max")] public double[] BoundsMax { get; set; } = Array.Empty<double>();
        [JsonPropertyName("precision")] public double Precision { get; set; }
        /// <summary>Stable Rhino layer GUID at this moment (Seal/Moment scrub restores membership).</summary>
        [JsonPropertyName("layer_id")] public string? LayerId { get; set; }
    }

    internal sealed class RecordSnapshot
    {
        [JsonPropertyName("alive")] public Dictionary<string, NodeSnapshot> Alive { get; set; } = new(StringComparer.Ordinal);
        [JsonPropertyName("removed")] public List<string> Removed { get; set; } = new();
        /// <summary>
        /// Timeline tip when this snapshot was written. Must match the record id (or remap alias)
        /// for Land to trust the photo. Null = legacy snapshot (pre tip-lock).
        /// </summary>
        [JsonPropertyName("captured_at_head")] public string? CapturedAtHead { get; set; }
    }

    /// <summary>
    /// True when the live Working viewport represents this record (tip-lock).
    /// Scrub / past Land / advanced tip must not photograph into another moment's ground truth.
    /// </summary>
    internal static bool ViewportRepresentsRecord(DocumentSession session, string recordId)
    {
        if (string.IsNullOrWhiteSpace(recordId)) return false;
        if (session.HistoryPreviewActive) return false;

        // Committed Land on an older moment: canvas is not the tip photo for a new Idle stamp.
        if (!string.IsNullOrEmpty(session.LandedRecordId)
            && !RecordIdsMatch(session.ProjectId, session.LandedRecordId, recordId))
            return false;

        if (string.IsNullOrEmpty(session.TimelineHead))
            return true;

        if (!RecordIdsMatch(session.ProjectId, session.TimelineHead, recordId))
            return false;

        // Viewing a different row while tip label still matches is unsafe.
        if (!string.IsNullOrEmpty(session.ViewingRecordId)
            && !RecordIdsMatch(session.ProjectId, session.ViewingRecordId, recordId)
            && !RecordIdsMatch(session.ProjectId, session.ViewingRecordId, session.TimelineHead))
            return false;

        return true;
    }

    /// <summary>Land may merge this Idle/capture photo only when tip-lock provenance matches.</summary>
    internal static bool IsTrustedGroundTruth(
        string projectId, string recordId, RecordSnapshot snap)
    {
        if (snap is null) return false;
        if (string.IsNullOrEmpty(snap.CapturedAtHead))
            return true; // legacy pre tip-lock snapshots

        foreach (var key in RecordIdLookupKeys(projectId, recordId))
        {
            if (string.Equals(snap.CapturedAtHead, key, StringComparison.Ordinal))
                return true;
        }

        var resolvedHead = ResolveRecordId(projectId, snap.CapturedAtHead);
        foreach (var key in RecordIdLookupKeys(projectId, recordId))
        {
            if (string.Equals(resolvedHead, key, StringComparison.Ordinal))
                return true;
            if (string.Equals(ResolveRecordId(projectId, key), snap.CapturedAtHead, StringComparison.Ordinal))
                return true;
        }

        return false;
    }

    private static bool RecordIdsMatch(string? projectId, string? a, string? b)
    {
        if (string.IsNullOrEmpty(a) || string.IsNullOrEmpty(b)) return false;
        if (string.Equals(a, b, StringComparison.Ordinal)) return true;
        if (string.IsNullOrEmpty(projectId)) return false;
        foreach (var key in RecordIdLookupKeys(projectId!, a!))
        {
            if (string.Equals(key, b, StringComparison.Ordinal)) return true;
        }
        foreach (var key in RecordIdLookupKeys(projectId!, b!))
        {
            if (string.Equals(key, a, StringComparison.Ordinal)) return true;
        }
        return string.Equals(
            ResolveRecordId(projectId!, a!),
            ResolveRecordId(projectId!, b!),
            StringComparison.Ordinal);
    }

    /// <summary>
    /// Cheap EndCommand seed: reuse capture-time pool refs already in session (no Dup/serialize).
    /// Prevents stranded local-only Land when Idle tip-locks out after a fast Extrude chain.
    /// </summary>
    internal static bool SeedGroundTruthFromSession(
        RhinoDoc doc, DocumentSession session, string recordId)
    {
        if (string.IsNullOrEmpty(session.ProjectId) || string.IsNullOrEmpty(recordId)) return false;
        if (!ViewportRepresentsRecord(session, recordId)) return false;

        var projectId = session.ProjectId!;
        if (HasRecoverableGeometry(projectId, recordId)) return true;

        var snap = BuildSnapshotFromSession(
            doc, session, client: null, projectId, allowSerializeRepair: false);
        if (snap.Alive.Count == 0 && snap.Removed.Count == 0) return false;

        snap.CapturedAtHead = recordId;
        session.SetGroundTruth(recordId, snap);
        PersistSnapshot(projectId, recordId, snap);
        return snap.Alive.Count == 0
            ? snap.Removed.Count > 0
            : AllPoolBlobsPresent(projectId, snap);
    }

    /// <summary>Observed viewport state right after a record was written — authoritative for Land.</summary>
    /// <returns>True when every alive tracked object has local pool bytes for recover.</returns>
    internal static bool CaptureGroundTruth(
        RhinoDoc doc, DocumentSession session, OooHttpClient client, string recordId)
    {
        if (string.IsNullOrEmpty(session.ProjectId) || string.IsNullOrEmpty(recordId)) return false;

        var projectId = session.ProjectId!;
        // Geometry already on disk: still refresh layer membership so Seal/Moment scrub
        // can restore layers without a Core pull (local-only Moments). Only when the
        // viewport is the Working tip — never while scrubbing a past Seal/Moment.
        if (HasRecoverableGeometry(projectId, recordId)
            && TryGetSnapshot(session, projectId, recordId, out var existing)
            && existing.Alive.Count > 0)
        {
            // Sealed records are frozen milestones — do not let a later viewport reconcile
            // rewrite the layer membership that was true when the Seal was named.
            if (!SealStore.TryGet(projectId, recordId, out _)
                && ViewportRepresentsRecord(session, recordId))
            {
                RefreshLayerMembership(doc, session, projectId, recordId, existing);
            }
            return true;
        }

        // Tip-lock: never stamp today's screen onto yesterday's moment.
        if (!ViewportRepresentsRecord(session, recordId))
        {
            if (TryGetSnapshot(session, projectId, recordId, out _))
                return HasRecoverableGeometry(projectId, recordId);
            OooLog.Debug(
                $"OOO: tip-lock skip ground truth for {BranchService.ShortRecordId(recordId)} "
                + $"(viewport tip={BranchService.ShortRecordId(session.TimelineHead ?? "")}).");
            return false;
        }

        var snap = BuildSnapshotFromSession(
            doc, session, client, projectId, allowSerializeRepair: true);
        snap.CapturedAtHead = recordId;

        session.SetGroundTruth(recordId, snap);
        PersistSnapshot(projectId, recordId, snap);

        if (snap.Alive.Count == 0)
            return snap.Removed.Count > 0;

        return AllPoolBlobsPresent(projectId, snap);
    }

    private static RecordSnapshot BuildSnapshotFromSession(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient? client,
        string projectId,
        bool allowSerializeRepair)
    {
        var snap = new RecordSnapshot();
        var aliveNodes = new HashSet<string>(StringComparer.Ordinal);

        foreach (var obj in doc.Objects.GetObjectList(ObjectType.AnyObject))
        {
            if (obj.IsDeleted || obj.Geometry is null || !CaptureService.IsDurableHistoryObject(obj))
                continue;
            if (SealGeometryCache.IsCacheObject(obj)) continue;
            if (!session.TryGetObject(obj.Id, out var st) || string.IsNullOrEmpty(st.NodeId)) continue;

            var matrix = ObjectRegistry.ObservedLogicalMatrix(session, obj);
            // Fast path: reuse the shape already on disk from capture. Re-serializing every
            // tracked object after each Extrude was a major Rhino lag source.
            var geoRef = TryReuseLocalGeomRef(session, projectId, st.NodeId);
            if (geoRef is null && allowSerializeRepair && client is not null)
            {
                geoRef = CaptureService.PersistGenesisGeometryForRepair(
                    doc, session, client, projectId, obj, matrix);
            }
            if (geoRef is null) continue;

            aliveNodes.Add(st.NodeId);
            snap.Alive[st.NodeId] = ToSnapshot(st.NodeId, obj, matrix, geoRef);
        }

        foreach (var node in session.MappedNodeIds())
        {
            if (aliveNodes.Contains(node)) continue;
            if (!session.TryGetGuidForNode(node, out var guid)) continue;
            var obj = doc.Objects.FindId(guid);
            if (obj is not null && !obj.IsDeleted) continue;
            snap.Removed.Add(node);
        }

        return snap;
    }

    /// <summary>Update layer GUIDs on an existing ground-truth snapshot (no re-serialize).</summary>
    private static void RefreshLayerMembership(
        RhinoDoc doc,
        DocumentSession session,
        string projectId,
        string recordId,
        RecordSnapshot snap)
    {
        var changed = false;
        foreach (var kvp in snap.Alive.ToList())
        {
            if (!session.TryGetGuidForNode(kvp.Key, out var id)) continue;
            var obj = doc.Objects.FindId(id);
            if (obj is null || obj.IsDeleted || SealGeometryCache.IsCacheObject(obj)) continue;
            var layerId = LayerIdOf(doc, obj);
            if (string.Equals(kvp.Value.LayerId, layerId, StringComparison.Ordinal)) continue;
            kvp.Value.LayerId = layerId;
            changed = true;
        }

        if (!changed) return;
        if (string.IsNullOrEmpty(snap.CapturedAtHead))
            snap.CapturedAtHead = recordId;
        session.SetGroundTruth(recordId, snap);
        PersistSnapshot(projectId, recordId, snap);
    }

    internal static string? LayerIdOf(RhinoDoc doc, RhinoObject obj)
    {
        var idx = obj.Attributes.LayerIndex;
        if (idx < 0 || idx >= doc.Layers.Count) return null;
        return doc.Layers[idx].Id.ToString();
    }

    /// <summary>
    /// Prefer observed truth over imperfect Core replay when rebuilding a moment.
    /// Suspect Idle photos (wrong tip) are ignored — Land still uses Core / capture refs.
    /// </summary>
    internal static void MergeGroundTruthIntoDesired(
        DocumentSession session, string projectId, string recordId,
        Dictionary<string, SpatialEntityDto> desired)
    {
        if (!TryGetSnapshot(session, projectId, recordId, out var snap)) return;
        if (!IsTrustedGroundTruth(projectId, recordId, snap))
        {
            OooLog.Debug(
                $"OOO Land: ignore suspect ground truth for {BranchService.ShortRecordId(recordId)} "
                + $"(captured_at_head={BranchService.ShortRecordId(snap.CapturedAtHead ?? "")}).");
            return;
        }

        foreach (var node in snap.Removed)
            desired.Remove(node);

        foreach (var kvp in snap.Alive)
        {
            var node = kvp.Key;
            var truth = kvp.Value;
            if (!desired.TryGetValue(node, out var entity))
            {
                entity = new SpatialEntityDto { NodeId = node, Kind = truth.Kind };
                desired[node] = entity;
            }

            entity.Removed = false;
            entity.Kind = truth.Kind;
            entity.Transform = new TransformDto { Matrix = (double[])truth.Matrix.Clone() };
            entity.Geometry = new GeometrySourceDto
            {
                Type = "buffer",
                Ref = new GeometryRefDto
                {
                    ContentHash = truth.ContentHash,
                    Format = truth.Format,
                    ByteLength = truth.ByteLength,
                },
            };
            // Observed layer membership is authoritative — Core replay can be stale for local-only Moments.
            if (!string.IsNullOrEmpty(truth.LayerId))
                entity.Appearance.Properties[AppearanceState.Layer] =
                    JsonSerializer.SerializeToElement(truth.LayerId);
        }
    }

    /// <summary>Ground truth is captured for Land merge only — never auto-rebuilds the live viewport.</summary>
    internal static void ScheduleAutoCorrect(RhinoDoc doc, DocumentSession session, string recordId)
    {
        // Intentionally no-op: idle re-Land purged the document while the user was mid-command.
    }

    /// <summary>
    /// When capture already wrote the identity-pose blob to the local pool, skip Dup+Serialize+upload.
    /// </summary>
    private static RecordBuilder.GeometryRefPayload? TryReuseLocalGeomRef(
        DocumentSession session, string projectId, string nodeId)
    {
        var last = session.GetLastGeomRef(nodeId);
        if (last is not null
            && !string.IsNullOrEmpty(last.ContentHash)
            && LocalGeometryPool.Has(projectId, last.ContentHash))
            return last;

        if (session.TryGetGeomShape(nodeId, out var hash)
            && !string.IsNullOrEmpty(hash)
            && LocalGeometryPool.Has(projectId, hash)
            && LocalGeometryPool.TryGet(projectId, hash, out var bytes)
            && bytes.Length > 0)
        {
            return new RecordBuilder.GeometryRefPayload(
                hash,
                RhinoGeometryBlob.Format,
                bytes.Length,
                Array.Empty<double>(),
                Array.Empty<double>(),
                0);
        }

        return null;
    }

    private static NodeSnapshot ToSnapshot(
        string nodeId, RhinoObject obj, double[] matrix, RecordBuilder.GeometryRefPayload geoRef) =>
        new()
        {
            NodeId = nodeId,
            Kind = obj.ObjectType.ToString(),
            GeometricClass = CaptureService.GeometricClassForObject(obj),
            Matrix = (double[])matrix.Clone(),
            ContentHash = geoRef.ContentHash,
            Format = geoRef.Format,
            ByteLength = geoRef.ByteLength,
            BoundsMin = geoRef.BoundsMin is { Length: > 0 }
                ? (double[])geoRef.BoundsMin.Clone()
                : Array.Empty<double>(),
            BoundsMax = geoRef.BoundsMax is { Length: > 0 }
                ? (double[])geoRef.BoundsMax.Clone()
                : Array.Empty<double>(),
            Precision = geoRef.Precision,
            LayerId = obj.Document is RhinoDoc d ? LayerIdOf(d, obj) : null,
        };

    private static RecordBuilder.GeometryRefPayload ToPayload(NodeSnapshot s) =>
        new(s.ContentHash, s.Format, s.ByteLength, s.BoundsMin, s.BoundsMax, s.Precision);

    /// <summary>Resolve a possibly-local record id to its current (server) id via the id remap store.</summary>
    internal static string ResolveRecordId(string vaultId, string recordId)
    {
        if (string.IsNullOrWhiteSpace(vaultId) || string.IsNullOrWhiteSpace(recordId)) return recordId;
        return IdRemapStore.ResolveRecord(vaultId, recordId);
    }

    /// <summary>
    /// Alias ground truth (session + on-disk) and the Seal warm cache from a local record id to its
    /// server id after journal flush, so History/Land/Seal all keep working under the new id.
    /// </summary>
    internal static void RemapRecord(string vaultId, string localId, string serverId)
    {
        if (string.IsNullOrWhiteSpace(vaultId)
            || string.IsNullOrWhiteSpace(localId)
            || string.IsNullOrWhiteSpace(serverId)
            || string.Equals(localId, serverId, StringComparison.Ordinal))
            return;

        foreach (var session in DocumentSession.ConnectedSessions())
        {
            if (string.Equals(session.ProjectId, vaultId, StringComparison.Ordinal))
                session.RemapGroundTruth(localId, serverId);
        }

        try
        {
            lock (StoreGate)
            {
                var all = LoadAll();
                if (all.TryGetValue(vaultId, out var byRecord)
                    && byRecord.TryGetValue(localId, out var snap)
                    && !byRecord.ContainsKey(serverId))
                {
                    byRecord[serverId] = snap;
                    SaveAll(all);
                }
            }
        }
        catch
        {
            // best-effort — disk alias only speeds up lookups; RecordIdLookupKeys still resolves.
        }

        SealGeometryCache.RemapRecord(vaultId, localId, serverId);
    }

    /// <summary>
    /// Candidate ids to probe for a ground-truth snapshot: the id as given, its resolved server id,
    /// and (if the given id is already the server id) the local id that was remapped to it. Ground
    /// truth may still be keyed by whichever side of the remap was current when it was captured.
    /// </summary>
    internal static IEnumerable<string> RecordIdLookupKeys(string vaultId, string recordId)
    {
        if (string.IsNullOrWhiteSpace(recordId)) yield break;
        yield return recordId;

        if (string.IsNullOrWhiteSpace(vaultId)) yield break;

        var resolved = IdRemapStore.ResolveRecord(vaultId, recordId);
        if (!string.Equals(resolved, recordId, StringComparison.Ordinal))
            yield return resolved;

        var local = IdRemapStore.FindLocalRecord(vaultId, recordId);
        if (!string.IsNullOrEmpty(local) && !string.Equals(local, recordId, StringComparison.Ordinal))
            yield return local!;
    }

    internal static bool IsInternalTimelineLabel(string? label) =>
        !string.IsNullOrWhiteSpace(label)
        && label.StartsWith("Self-learn", StringComparison.OrdinalIgnoreCase);

    internal static void PersistSnapshot(string projectId, string recordId, RecordSnapshot snap)
    {
        try
        {
            lock (StoreGate)
            {
                var all = LoadAll();
                if (!all.TryGetValue(projectId, out var byRecord))
                {
                    byRecord = new Dictionary<string, RecordSnapshot>(StringComparer.Ordinal);
                    all[projectId] = byRecord;
                }
                byRecord[recordId] = snap;
                SaveAll(all);
            }
        }
        catch
        {
            // best-effort
        }
    }

    /// <summary>
    /// Session or disk ground-truth snapshot for Seal warm / scrub materialize / scrub appearance.
    /// Applies the same tip-lock trust rule as Land (<see cref="MergeGroundTruthIntoDesired"/>), so
    /// hover and click can never show two different geometries for one Moment.
    /// </summary>
    internal static bool TryGetRecordSnapshot(
        DocumentSession session, string projectId, string recordId, out RecordSnapshot snap)
    {
        if (!TryGetSnapshot(session, projectId, recordId, out snap)) return false;
        if (IsTrustedGroundTruth(projectId, recordId, snap)) return true;

        OooLog.Debug(
            $"OOO scrub: ignore suspect ground truth for {BranchService.ShortRecordId(recordId)} "
            + $"(captured_at_head={BranchService.ShortRecordId(snap.CapturedAtHead ?? "")}); click travels via Core.");
        snap = new RecordSnapshot();
        return false;
    }

    private static bool TryGetSnapshot(
        DocumentSession session, string projectId, string recordId, out RecordSnapshot snap)
    {
        foreach (var key in RecordIdLookupKeys(projectId, recordId))
        {
            if (session.TryGetGroundTruth(key, out snap!))
            {
                if (snap.Alive.Count > 0 || snap.Removed.Count > 0) return true;
                continue;
            }

            try
            {
                lock (StoreGate)
                {
                    if (LoadAll().TryGetValue(projectId, out var byRecord)
                        && byRecord.TryGetValue(key, out var stored))
                    {
                        snap = stored;
                        session.SetGroundTruth(recordId, snap);
                        if (snap.Alive.Count > 0 || snap.Removed.Count > 0) return true;
                        continue;
                    }
                }
            }
            catch
            {
                // ignore
            }
        }

        snap = new RecordSnapshot();
        return false;
    }

    private static Dictionary<string, Dictionary<string, RecordSnapshot>> LoadAll()
    {
        var path = OooLocalStore.PathFor(StoreFile);
        if (!File.Exists(path)) return new(StringComparer.Ordinal);
        var json = File.ReadAllText(path);
        return JsonSerializer.Deserialize<Dictionary<string, Dictionary<string, RecordSnapshot>>>(json)
               ?? new(StringComparer.Ordinal);
    }

    private static void SaveAll(Dictionary<string, Dictionary<string, RecordSnapshot>> all)
    {
        var path = OooLocalStore.PathFor(StoreFile);
        File.WriteAllText(path, JsonSerializer.Serialize(all));
    }

    /// <summary>Record ids with a non-empty local ground-truth snapshot (newest last).</summary>
    internal static IReadOnlyList<string> ListRecordIds(string projectId)
    {
        try
        {
            lock (StoreGate)
            {
                if (!LoadAll().TryGetValue(projectId, out var byRecord) || byRecord.Count == 0)
                    return Array.Empty<string>();
                return byRecord
                    .Where(kvp => kvp.Value.Alive.Count > 0 || kvp.Value.Removed.Count > 0)
                    .Select(kvp => kvp.Key)
                    .OrderBy(id => id, StringComparer.Ordinal)
                    .ToList();
            }
        }
        catch
        {
            return Array.Empty<string>();
        }
    }

    /// <summary>Richest local ground-truth head (most alive nodes; ties → newest record id).</summary>
    internal static string? BestLocalHead(string projectId)
    {
        try
        {
            lock (StoreGate)
            {
                if (!LoadAll().TryGetValue(projectId, out var byRecord) || byRecord.Count == 0)
                    return null;

                string? best = null;
                var bestAlive = -1;
                foreach (var kvp in byRecord)
                {
                    var alive = kvp.Value.Alive.Count;
                    if (alive <= 0) continue;
                    if (alive > bestAlive
                        || (alive == bestAlive
                            && string.CompareOrdinal(kvp.Key, best ?? "") > 0))
                    {
                        bestAlive = alive;
                        best = kvp.Key;
                    }
                }
                return best;
            }
        }
        catch
        {
            return null;
        }
    }

    internal static bool HasLocalGeometry(string projectId, string recordId)
    {
        try
        {
            lock (StoreGate)
            {
                return LoadAll().TryGetValue(projectId, out var byRecord)
                       && byRecord.TryGetValue(recordId, out var snap)
                       && snap.Alive.Count > 0;
            }
        }
        catch
        {
            return false;
        }
    }

    /// <summary>Ground-truth snapshot exists and every alive node has a local pool blob.</summary>
    internal static bool HasRecoverableGeometry(string projectId, string recordId)
    {
        try
        {
            lock (StoreGate)
            {
                if (!LoadAll().TryGetValue(projectId, out var byRecord))
                    return false;

                foreach (var key in RecordIdLookupKeys(projectId, recordId))
                {
                    if (!byRecord.TryGetValue(key, out var snap)) continue;

                    if (snap.Alive.Count == 0)
                    {
                        if (snap.Removed.Count > 0) return true;
                        continue;
                    }

                    if (AllPoolBlobsPresent(projectId, snap)) return true;
                }

                return false;
            }
        }
        catch
        {
            return false;
        }
    }

    private static bool AllPoolBlobsPresent(string projectId, RecordSnapshot snap)
    {
        foreach (var node in snap.Alive.Values)
        {
            if (string.IsNullOrWhiteSpace(node.ContentHash)) return false;
            if (!LocalGeometryPool.Has(projectId, node.ContentHash)) return false;
        }
        return true;
    }

    /// <summary>Richest local head whose pool mirror can rebuild every alive node.</summary>
    internal static string? BestRecoverableHead(string projectId)
    {
        try
        {
            lock (StoreGate)
            {
                if (!LoadAll().TryGetValue(projectId, out var byRecord) || byRecord.Count == 0)
                    return null;

                string? best = null;
                var bestAlive = -1;
                foreach (var kvp in byRecord)
                {
                    var snap = kvp.Value;
                    if (snap.Alive.Count <= 0) continue;
                    if (!AllPoolBlobsPresent(projectId, snap)) continue;

                    var alive = snap.Alive.Count;
                    if (alive > bestAlive
                        || (alive == bestAlive
                            && string.CompareOrdinal(kvp.Key, best ?? "") > 0))
                    {
                        bestAlive = alive;
                        best = kvp.Key;
                    }
                }
                return best;
            }
        }
        catch
        {
            return null;
        }
    }

    /// <summary>Upload local pool bytes back to Core after recover (best-effort, idle-safe).</summary>
    internal static void RehydrateCorePool(OooHttpClient client, string projectId, string recordId)
    {
        if (string.IsNullOrWhiteSpace(projectId) || string.IsNullOrWhiteSpace(recordId)) return;

        RecordSnapshot snap;
        try
        {
            lock (StoreGate)
            {
                if (!LoadAll().TryGetValue(projectId, out var byRecord)
                    || !byRecord.TryGetValue(recordId, out snap!))
                    return;
            }
        }
        catch
        {
            return;
        }

        foreach (var node in snap.Alive.Values)
        {
            if (string.IsNullOrWhiteSpace(node.ContentHash)) continue;
            if (!LocalGeometryPool.TryGet(projectId, node.ContentHash, out var bytes)) continue;

            try
            {
                if (client.PoolHasAsync(projectId, node.ContentHash).GetAwaiter().GetResult())
                    continue;
                client.PoolPutAsync(projectId, bytes).GetAwaiter().GetResult();
            }
            catch
            {
                // best-effort — local mirror still authoritative for this machine
            }
        }
    }

    /// <summary>History rows from local ground truth when Core is empty/wiped.</summary>
    internal static HistoryEntry[] HistoryFromLocal(string projectId, string timelineId = "tl_main")
    {
        var ids = ListRecordIds(projectId);
        if (ids.Count == 0) return Array.Empty<HistoryEntry>();

        return ids.Select(id => new HistoryEntry
        {
            RecordId = id,
            TimelineId = timelineId,
            Timestamp = TimestampFromRecordId(id),
            Label = "Recovered moment",
            Actor = System.Environment.UserName,
            Tool = "rhino",
        }).ToArray();
    }

    internal static string TimestampFromRecordId(string recordId)
    {
        // rec_202607100348394275 → 2026-07-10T03:48:39.4275Z (best-effort)
        if (recordId.Length >= 18 && recordId.StartsWith("rec_", StringComparison.Ordinal))
        {
            var d = recordId.Substring(4);
            if (d.Length >= 14
                && int.TryParse(d.Substring(0, 4), out _)
                && int.TryParse(d.Substring(4, 2), out _)
                && int.TryParse(d.Substring(6, 2), out _))
            {
                return $"{d.Substring(0, 4)}-{d.Substring(4, 2)}-{d.Substring(6, 2)}"
                       + $"T{d.Substring(8, 2)}:{d.Substring(10, 2)}:{d.Substring(12, 2)}Z";
            }
        }
        return DateTime.UtcNow.ToString("o");
    }

    /// <summary>Pure tip-lock + Land trust policy for OooSelfTest (no Rhino doc IO).</summary>
    internal static bool SelfTestTipLockPolicy()
    {
        if (TipLockRule.IndexOf("Never overwrite", StringComparison.OrdinalIgnoreCase) < 0)
            return false;
        if (TipLockRule.IndexOf("does not require Idle success", StringComparison.OrdinalIgnoreCase) < 0)
            return false;

        var session = new DocumentSession
        {
            ProjectId = "vault_tiplock_selftest",
            TimelineHead = "rec_b",
            HistoryPreviewActive = false,
        };
        if (ViewportRepresentsRecord(session, "rec_a")) return false;

        session.TimelineHead = "rec_a";
        if (!ViewportRepresentsRecord(session, "rec_a")) return false;

        session.HistoryPreviewActive = true;
        if (ViewportRepresentsRecord(session, "rec_a")) return false;
        session.HistoryPreviewActive = false;

        session.LandedRecordId = "rec_past";
        if (ViewportRepresentsRecord(session, "rec_a")) return false;
        session.LandedRecordId = null;

        var legacy = new RecordSnapshot();
        if (!IsTrustedGroundTruth(session.ProjectId!, "rec_a", legacy)) return false;

        var wrongTip = new RecordSnapshot { CapturedAtHead = "rec_b" };
        if (IsTrustedGroundTruth(session.ProjectId!, "rec_a", wrongTip)) return false;

        var rightTip = new RecordSnapshot { CapturedAtHead = "rec_a" };
        if (!IsTrustedGroundTruth(session.ProjectId!, "rec_a", rightTip)) return false;

        return true;
    }
}
