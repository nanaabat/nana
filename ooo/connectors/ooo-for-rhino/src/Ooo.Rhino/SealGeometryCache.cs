using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using Ooo.Client;
using Rhino;
using Rhino.DocObjects;
using Rhino.Geometry;

namespace Ooo.Rhino;

/// <summary>
/// Echo-stage warm cache for ~0s scrub (hybrid EchoHistory API).
/// Warm sets are hidden objects tagged by record id; Show Activate show/hides only.
/// Sets are immutable per record (no cross-record Transform that drops source keys).
/// Working visibility is snapshot-parked (all non-Echo visibles) and restored exactly.
/// LRU-capped; stripped on Save. Invalidate on Connect / sheet / Knife / Zip.
/// </summary>
internal static class SealGeometryCache
{
    internal const string UserKey = "ooo_seal_cache_record";
    internal const string MarkerKey = "ooo_seal_cache";

    /// <summary>
    /// Preview may build a Moment synchronously from in-memory genesis shapes (clone-on-write into
    /// a new hidden set). It never transforms another set and never mutates Working.
    /// </summary>
    internal const bool PreviewMayTransformScrub = true;

    private const int MaxCachedRecords = 32;

    private static readonly object Gate = new();
    private static readonly Dictionary<string, CacheSet> ByKey = new(StringComparer.Ordinal);
    private static readonly LinkedList<string> Lru = new();
    private static string? _activeKey;
    /// <summary>Guid → prior Visible before park (exact restore).</summary>
    private static Dictionary<Guid, bool>? _parkedWorkingVisibility;
    /// <summary>
    /// Working node → shape hash before Echo stage. Activate overwrites SetGeomShape with the past
    /// record's hash; without restoring, the next reshape check false-fires geometry.modified.
    /// </summary>
    private static Dictionary<string, string>? _parkedGeomShapes;

    internal sealed class CacheSet
    {
        public HashSet<Guid> Guids { get; } = new();
        public Dictionary<Guid, string> NodeByGuid { get; } = new();
        public Dictionary<string, string> HashByNode { get; } = new(StringComparer.Ordinal);
        public Dictionary<string, double[]> MatrixByNode { get; } = new(StringComparer.Ordinal);
        public Dictionary<string, Guid> GuidByNode { get; } = new(StringComparer.Ordinal);
    }

    /// <summary>Mutable buffer while <see cref="SealWarmQueue"/> Idle-slices a hidden build.</summary>
    internal sealed class BuildBuffer
    {
        public string VaultId { get; }
        public string RecordId { get; }
        internal CacheSet Set { get; } = new();
        public int Count => Set.Guids.Count;

        public BuildBuffer(string vaultId, string recordId)
        {
            VaultId = vaultId;
            RecordId = recordId;
        }

        public void Add(Guid id, string nodeId, string contentHash, double[]? matrix)
        {
            Set.Guids.Add(id);
            Set.NodeByGuid[id] = nodeId;
            Set.GuidByNode[nodeId] = id;
            if (!string.IsNullOrEmpty(contentHash))
                Set.HashByNode[nodeId] = contentHash;
            if (matrix is { Length: 16 })
                Set.MatrixByNode[nodeId] = matrix;
        }
    }

    private static string Key(string vaultId, string recordId) =>
        vaultId + "|" + recordId;

    internal static bool IsCacheObject(RhinoObject obj)
    {
        if (obj is null) return false;
        return obj.Attributes.GetUserString(UserKey) is { Length: > 0 }
               || obj.Attributes.GetUserString(MarkerKey) is { Length: > 0 };
    }

    internal static bool IsCacheGuid(string? vaultId, Guid id)
    {
        if (string.IsNullOrEmpty(vaultId)) return false;
        lock (Gate)
        {
            foreach (var kvp in ByKey)
            {
                if (!kvp.Key.StartsWith(vaultId + "|", StringComparison.Ordinal)) continue;
                if (kvp.Value.Guids.Contains(id)) return true;
            }
        }
        return false;
    }

    internal static bool Has(string vaultId, string recordId)
    {
        if (string.IsNullOrEmpty(vaultId) || string.IsNullOrEmpty(recordId)) return false;
        lock (Gate)
            return ByKey.TryGetValue(Key(vaultId, recordId), out var set) && set.Guids.Count > 0;
    }

    /// <summary>True when an Echo cache set is currently shown (past scrub / mistaken tip overlay).</summary>
    internal static bool HasActiveCache()
    {
        lock (Gate)
            return _activeKey is not null && ByKey.TryGetValue(_activeKey, out var set) && set.Guids.Count > 0;
    }

    /// <summary>
    /// True when any Echo-tagged cache object exists in the doc (active, hidden warm, or orphan).
    /// Undo must not capture while these are present — Rhino Undo can revive them as "creates."
    /// </summary>
    internal static bool AnyCacheObjectsInDoc(RhinoDoc doc)
    {
        if (doc is null) return false;
        foreach (var obj in doc.Objects.GetObjectList(ObjectType.AnyObject))
        {
            if (obj.IsDeleted) continue;
            if (IsCacheObject(obj)) return true;
        }
        return false;
    }

    internal static BuildBuffer BeginBuildBuffer(string vaultId, string recordId) =>
        new(vaultId, recordId);

    internal static void DiscardBuildBuffer(RhinoDoc doc, BuildBuffer buffer)
    {
        if (doc is null || buffer is null) return;
        DeleteSet(doc, buffer.Set);
    }

    internal static void CommitBuildBuffer(RhinoDoc doc, DocumentSession session, BuildBuffer buffer)
    {
        if (doc is null || buffer is null || buffer.Set.Guids.Count == 0) return;
        var key = Key(buffer.VaultId, buffer.RecordId);
        lock (Gate)
        {
            if (ByKey.TryGetValue(key, out var prior))
                DeleteSet(doc, prior);
            ByKey[key] = buffer.Set;
            TouchLruUnlocked(key);
            EvictOverflowUnlocked(doc, keepKey: key);
        }
        OooLog.Debug(
            $"OOO Seal cache commit @ {BranchService.ShortRecordId(buffer.RecordId)} ({buffer.Set.Guids.Count} objs)");
    }

    internal static Guid AddHiddenCacheObject(
        RhinoDoc doc,
        GeometryBase geo,
        ObjectAttributes? baseAttrs,
        string recordId)
    {
        var attrs = baseAttrs?.Duplicate() ?? new ObjectAttributes();
        attrs.Visible = false;
        attrs.SetUserString(UserKey, recordId);
        attrs.SetUserString(MarkerKey, "1");
        return AddGeometryWithoutUndo(doc, geo, attrs);
    }

    /// <summary>
    /// Show cached geometry for <paramref name="recordId"/> (~0s).
    /// Tip: restore Working only (never tip-cache overlay). Past: park Working, show Echo set.
    /// </summary>
    internal static bool TryActivate(
        RhinoDoc doc,
        DocumentSession session,
        string recordId,
        out long elapsedMs)
    {
        elapsedMs = 0;
        if (doc is null || string.IsNullOrEmpty(session.ProjectId) || string.IsNullOrEmpty(recordId))
            return false;

        // Tip Seal/Working must show real modeling geometry. Tip-cache Activate parked Working
        // and left Echo duplicates visible → layered geometry + Undo against cache.
        if (string.Equals(session.TimelineHead, recordId, StringComparison.Ordinal))
        {
            var tipSw = Stopwatch.StartNew();
            RestoreWorking(doc, session);
            ApplySessionLandFlags(session, recordId);
            tipSw.Stop();
            elapsedMs = tipSw.ElapsedMilliseconds;
            return true;
        }

        var sw = Stopwatch.StartNew();
        var vaultId = session.ProjectId!;
        var key = Key(vaultId, recordId);
        CacheSet? set;
        lock (Gate)
        {
            if (!ByKey.TryGetValue(key, out set) || set.Guids.Count == 0)
                return false;
            TouchLruUnlocked(key);
        }

        try
        {
            using (CaptureMute.Begin(session))
            {
                ParkWorkingIfNeeded(doc, session);
                HideActiveCache(doc);

                foreach (var id in set.Guids.ToList())
                {
                    var obj = doc.Objects.FindId(id);
                    if (obj is null || obj.IsDeleted)
                    {
                        lock (Gate) set.Guids.Remove(id);
                        continue;
                    }

                    var attrs = obj.Attributes.Duplicate();
                    attrs.Visible = true;
                    attrs.SetUserString(UserKey, recordId);
                    attrs.SetUserString(MarkerKey, "1");
                    doc.Objects.ModifyAttributes(obj, attrs, quiet: true);

                    if (set.NodeByGuid.TryGetValue(id, out var node) && !string.IsNullOrEmpty(node))
                    {
                        var matrix = set.MatrixByNode.TryGetValue(node, out var m) && m is { Length: 16 }
                            ? m
                            : ObjectRegistry.ObservedLogicalMatrix(session, obj);
                        session.SetObject(id, node, matrix);
                        if (set.HashByNode.TryGetValue(node, out var hash) && !string.IsNullOrEmpty(hash))
                            session.SetGeomShape(node, hash);
                    }
                }

                lock (Gate) _activeKey = key;
                ApplySessionLandFlags(session, recordId);
                ScrubAppearance.ApplyForRecord(doc, session, recordId, set.GuidByNode);

                doc.Views.Redraw();
            }

            sw.Stop();
            elapsedMs = sw.ElapsedMilliseconds;
            EsiPlatformClient.EmitFireAndForget("land.seal_swap_ms", new Dictionary<string, object>
            {
                ["vault_id"] = vaultId,
                ["record_id"] = recordId,
                ["ms"] = elapsedMs,
                ["objects"] = set.Guids.Count,
                ["path"] = "cache",
            });
            OooLog.Debug($"OOO Seal cache swap @ {BranchService.ShortRecordId(recordId)} in {elapsedMs}ms");
            return true;
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO Seal cache swap failed: {ex.Message}");
            return false;
        }
    }

    /// <summary>
    /// Hard lock: scrub may Transform/Replace only tagged cache objects — never Working geometry.
    /// </summary>
    internal static bool MayMutateGeometryForScrub(bool isCacheObject) => isCacheObject;

    /// <summary>
    /// B path (~0s): every alive node's genesis shape is already in memory (deserialized by a prior
    /// warm build, Land, or capture), so build this Moment's hidden set synchronously as
    /// <c>genesis(content_hash) * matrix</c>, the exact same materializer Land and the warm queue
    /// use. Never derives pose from another cache set (the old delta-clone path misread composed
    /// matrices as bbox fingerprints and squashed Moments into unit cubes). Never touches Working.
    /// Falls back (returns false → Warming) when any shape would need pool deserialization.
    /// </summary>
    internal static bool TryMaterializeScrub(
        RhinoDoc doc,
        DocumentSession session,
        string recordId,
        out long elapsedMs)
    {
        elapsedMs = 0;
        if (doc is null || string.IsNullOrEmpty(session.ProjectId) || string.IsNullOrEmpty(recordId))
            return false;
        if (!PreviewMayTransformScrub)
            return false;
        if (!SelfLearnService.TryGetRecordSnapshot(session, session.ProjectId!, recordId, out var target)
            || target.Alive.Count == 0)
            return false;

        var vaultId = session.ProjectId!;
        var targetKey = Key(vaultId, recordId);

        // All shapes must be in the in-memory genesis cache; otherwise let the Idle warm queue
        // deserialize them in slices (never stall the scrub thread on File3dm decode).
        var genesisByNode = new Dictionary<string, GeometryBase>(StringComparer.Ordinal);
        foreach (var kvp in target.Alive)
        {
            var want = kvp.Value;
            if (string.IsNullOrEmpty(want.ContentHash)) return false;
            if (string.Equals(want.Format, BlockDefinitionBlob.Format, StringComparison.Ordinal))
                return false; // block instances: warm/Land path only
            if (!session.TryGetGenesisByHash(want.ContentHash, out var genesis) || genesis is null)
                return false;
            genesisByNode[kvp.Key] = genesis;
        }

        var sw = Stopwatch.StartNew();
        var newSet = new CacheSet();
        var stagedIds = new List<Guid>();
        try
        {
            using (CaptureMute.Begin(session))
            using (DisableUndoRecording(doc))
            {
                // Build hidden first so a mid-loop failure never blanks the viewport.
                foreach (var kvp in target.Alive)
                {
                    var nodeId = kvp.Key;
                    var want = kvp.Value;
                    var geo = genesisByNode[nodeId].Duplicate();
                    if (want.Matrix is { Length: 16 })
                        geo.Transform(RhinoTransformUtil.FromMatrix(want.Matrix));

                    var id = AddHiddenCacheObject(
                        doc, geo, AppearanceState.ForGeometryPool(null), recordId);
                    if (id == Guid.Empty)
                    {
                        DeleteSet(doc, newSet);
                        return false;
                    }

                    stagedIds.Add(id);
                    var matrix = want.Matrix is { Length: 16 } ? want.Matrix : TransformMatrix.Identity();
                    newSet.Guids.Add(id);
                    newSet.NodeByGuid[id] = nodeId;
                    newSet.GuidByNode[nodeId] = id;
                    newSet.HashByNode[nodeId] = want.ContentHash;
                    newSet.MatrixByNode[nodeId] = matrix;

                    // Ground-truth layer first (pull appearance is layered on by ScrubAppearance).
                    if (!string.IsNullOrEmpty(want.LayerId)
                        && doc.Objects.FindId(id) is { IsDeleted: false } added)
                        ScrubAppearance.ApplyLayerOnly(doc, added, want.LayerId!);
                }

                ParkWorkingIfNeeded(doc, session);
                HideActiveCache(doc);

                foreach (var id in stagedIds)
                {
                    var added = doc.Objects.FindId(id);
                    if (added is null) continue;
                    var show = added.Attributes.Duplicate();
                    show.Visible = true;
                    doc.Objects.ModifyAttributes(added, show, quiet: true);
                    if (newSet.NodeByGuid.TryGetValue(id, out var nodeId))
                    {
                        session.SetObject(id, nodeId, newSet.MatrixByNode[nodeId]);
                        if (newSet.HashByNode.TryGetValue(nodeId, out var hash))
                            session.SetGeomShape(nodeId, hash);
                    }
                }

                lock (Gate)
                {
                    if (ByKey.TryGetValue(targetKey, out var prior) && !ReferenceEquals(prior, newSet))
                        DeleteSet(doc, prior);
                    ByKey[targetKey] = newSet;
                    _activeKey = targetKey;
                    TouchLruUnlocked(targetKey);
                    EvictOverflowUnlocked(doc, keepKey: targetKey);
                }

                ApplySessionLandFlags(session, recordId);
                ScrubAppearance.ApplyForRecord(doc, session, recordId, newSet.GuidByNode);
                doc.Views.Redraw();
            }

            sw.Stop();
            elapsedMs = sw.ElapsedMilliseconds;
            EsiPlatformClient.EmitFireAndForget("land.seal_swap_ms", new Dictionary<string, object>
            {
                ["vault_id"] = vaultId,
                ["record_id"] = recordId,
                ["ms"] = elapsedMs,
                ["objects"] = newSet.Guids.Count,
                ["path"] = "genesis_clone",
            });
            OooLog.Debug(
                $"OOO Seal scrub (genesis clone) @ {BranchService.ShortRecordId(recordId)} in {elapsedMs}ms");
            return true;
        }
        catch (Exception ex)
        {
            DeleteSet(doc, newSet);
            OooLog.Debug($"OOO Seal scrub (genesis clone) failed: {ex.Message}");
            return false;
        }
    }

    /// <summary>True when this record's Echo set is the one currently shown.</summary>
    internal static bool IsActiveRecord(string? vaultId, string? recordId)
    {
        if (string.IsNullOrEmpty(vaultId) || string.IsNullOrEmpty(recordId)) return false;
        lock (Gate)
            return string.Equals(_activeKey, Key(vaultId!, recordId!), StringComparison.Ordinal);
    }

    /// <summary>Pure policy checks for OooSelfTest (no RhinoDoc required).</summary>
    internal static bool SelfTestHardLockPolicy()
    {
        if (MayMutateGeometryForScrub(isCacheObject: false)) return false;
        if (!MayMutateGeometryForScrub(isCacheObject: true)) return false;
        // Warm path marker: cache user strings must be recognized.
        return !string.IsNullOrEmpty(UserKey) && !string.IsNullOrEmpty(MarkerKey);
    }

    private static void ApplySessionLandFlags(DocumentSession session, string recordId)
    {
        session.ViewingRecordId = recordId;
        var isTip = string.Equals(session.TimelineHead, recordId, StringComparison.Ordinal);
        if (isTip)
        {
            session.LandedRecordId = null;
            session.LandedRecordLabel = null;
            session.HistoryPreviewActive = false;
            session.ClearPastEditBase();
        }
        else
        {
            session.LandedRecordId = recordId;
            session.HistoryPreviewActive = true;
            session.SetPastEditBase(recordId, session.LandedRecordLabel);
        }
    }

    /// <summary>
    /// After cold Land, Working is the truth. Do NOT retag Working as Echo cache — that made
    /// Park skip tip objects (doubles) and let Undo operate on Seal cache geometry.
    /// Schedule a separate hidden warm set instead.
    /// </summary>
    internal static void PromoteFromViewport(
        RhinoDoc doc,
        DocumentSession session,
        string recordId)
    {
        if (doc is null || string.IsNullOrEmpty(session.ProjectId) || string.IsNullOrEmpty(recordId))
            return;

        using (CaptureMute.Begin(session))
        using (DisableUndoRecording(doc))
        {
            HideActiveCache(doc);
            // Untag + show tracked Working (legacy Promote had stamped ooo_seal_cache on tip objects).
            foreach (var id in session.TrackedObjectIds.ToList())
            {
                var obj = doc.Objects.FindId(id);
                if (obj is null || obj.IsDeleted) continue;
                var attrs = obj.Attributes.Duplicate();
                var changed = false;
                if (!string.IsNullOrEmpty(attrs.GetUserString(UserKey)))
                {
                    attrs.DeleteUserString(UserKey);
                    changed = true;
                }
                if (!string.IsNullOrEmpty(attrs.GetUserString(MarkerKey)))
                {
                    attrs.DeleteUserString(MarkerKey);
                    changed = true;
                }
                if (!attrs.Visible)
                {
                    attrs.Visible = true;
                    changed = true;
                }
                if (changed)
                    doc.Objects.ModifyAttributes(obj, attrs, quiet: true);
            }

            // Drop cache keys that pointed at Working GUIDs (legacy retag sets).
            lock (Gate)
            {
                var tracked = new HashSet<Guid>(session.TrackedObjectIds);
                var remove = new List<string>();
                foreach (var kvp in ByKey)
                {
                    if (kvp.Value.Guids.Count == 0) continue;
                    if (kvp.Value.Guids.All(tracked.Contains))
                        remove.Add(kvp.Key);
                }
                foreach (var k in remove)
                {
                    ByKey.Remove(k);
                    Lru.Remove(k);
                }
                _activeKey = null;
                _parkedWorkingVisibility = null;
            }
        }

        SealWarmQueue.Enqueue(doc, session, recordId, SealWarmQueue.Priority.Neighbor);
        OooLog.Debug(
            $"OOO Seal cache promote skipped retag @ {BranchService.ShortRecordId(recordId)} (Working stays Working)");
    }

    /// <summary>
    /// Leave Echo stage: hide active cache, restore parked Working visibility, and rebind
    /// session node→Guid to Working (Activate/TransformScrub remapped onto cache Guids).
    /// </summary>
    internal static void RestoreWorking(RhinoDoc doc, DocumentSession session)
    {
        if (doc is null || session is null) return;
        using (CaptureMute.Begin(session))
        {
            HideActiveCache(doc);
            Dictionary<Guid, bool>? parked;
            Dictionary<string, string>? parkedShapes;
            lock (Gate)
            {
                parked = _parkedWorkingVisibility;
                _parkedWorkingVisibility = null;
                parkedShapes = _parkedGeomShapes;
                _parkedGeomShapes = null;
                _activeKey = null;
            }

            if (parked is { Count: > 0 })
            {
                foreach (var kvp in parked)
                {
                    var obj = doc.Objects.FindId(kvp.Key);
                    if (obj is null || obj.IsDeleted) continue;
                    if (obj.Attributes.Visible == kvp.Value) continue;
                    var attrs = obj.Attributes.Duplicate();
                    attrs.Visible = kvp.Value;
                    doc.Objects.ModifyAttributes(obj, attrs, quiet: true);
                }

                doc.Views.Redraw();
            }

            RemapSessionIdentityToWorking(doc, session);

            // Working shape memory back to what it was before the Echo stage borrowed it.
            if (parkedShapes is not null)
                session.RestoreGeomShapes(parkedShapes);
        }
    }

    /// <summary>
    /// After Rhino's Show / ShowSelected (which un-hide every hidden object, warm sets included):
    /// re-hide every non-active Echo cache object and, while an Echo stage is up, re-park Working.
    /// Otherwise one keystroke layers up to <see cref="MaxCachedRecords"/> Moments over the canvas.
    /// </summary>
    internal static void ReassertEchoStage(RhinoDoc doc)
    {
        if (doc is null) return;
        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);

        HashSet<Guid>? activeGuids = null;
        Dictionary<Guid, bool>? parked;
        lock (Gate)
        {
            if (_activeKey is not null && ByKey.TryGetValue(_activeKey, out var active))
                activeGuids = new HashSet<Guid>(active.Guids);
            parked = _parkedWorkingVisibility is null
                ? null
                : new Dictionary<Guid, bool>(_parkedWorkingVisibility);
        }

        var hidden = 0;
        using (CaptureMute.Begin(session))
        {
            foreach (var obj in doc.Objects.GetObjectList(ObjectType.AnyObject).ToList())
            {
                if (obj.IsDeleted || !obj.Attributes.Visible) continue;
                var isCache = IsCacheObject(obj);
                var shouldHide = isCache
                    ? activeGuids is null || !activeGuids.Contains(obj.Id)
                    : parked is not null && parked.ContainsKey(obj.Id);
                if (!shouldHide) continue;
                var attrs = obj.Attributes.Duplicate();
                attrs.Visible = false;
                doc.Objects.ModifyAttributes(obj, attrs, quiet: true);
                hidden++;
            }
        }

        if (hidden > 0)
        {
            doc.Views.Redraw();
            OooLog.Debug($"OOO Echo stage reasserted after Show ({hidden} re-hidden)");
        }
    }

    /// <summary>
    /// Leave the Echo stage before Land rebuilds Working. Warm cache objects remain available for
    /// later previews, but none may stay visible beside the newly materialized Working geometry.
    /// The full tagged-object sweep also covers an orphaned cache set whose active key was lost.
    /// </summary>
    internal static void PrepareForAbsoluteLand(RhinoDoc doc, DocumentSession session)
    {
        if (doc is null || session is null) return;
        RestoreWorking(doc, session);

        using (CaptureMute.Begin(session))
        {
            foreach (var obj in doc.Objects.GetObjectList(ObjectType.AnyObject).ToList())
            {
                if (obj.IsDeleted || !IsCacheObject(obj) || !obj.Attributes.Visible) continue;
                var attrs = obj.Attributes.Duplicate();
                attrs.Visible = false;
                doc.Objects.ModifyAttributes(obj, attrs, quiet: true);
            }
        }
    }

    /// <summary>
    /// Drop Echo cache Guids from session tracking and point each node back at Working.
    /// </summary>
    private static void RemapSessionIdentityToWorking(RhinoDoc doc, DocumentSession session)
    {
        var cacheGuids = new HashSet<Guid>();
        foreach (var id in session.TrackedObjectIds)
        {
            var obj = doc.Objects.FindId(id);
            if (obj is not null && !obj.IsDeleted && IsCacheObject(obj))
                cacheGuids.Add(id);
        }

        lock (Gate)
        {
            foreach (var set in ByKey.Values)
            {
                foreach (var id in set.Guids)
                    cacheGuids.Add(id);
            }
        }

        if (cacheGuids.Count == 0) return;
        session.DropEchoCacheIdentity(cacheGuids);
    }

    /// <summary>Remap warm cache key when journal flush replaces local record id.</summary>
    internal static void RemapRecord(string vaultId, string localId, string serverId)
    {
        if (string.IsNullOrEmpty(vaultId)
            || string.IsNullOrEmpty(localId)
            || string.IsNullOrEmpty(serverId)
            || string.Equals(localId, serverId, StringComparison.Ordinal))
            return;

        var from = Key(vaultId, localId);
        var to = Key(vaultId, serverId);
        lock (Gate)
        {
            if (!ByKey.TryGetValue(from, out var set)) return;
            ByKey.Remove(from);
            Lru.Remove(from);
            ByKey[to] = set;
            TouchLruUnlocked(to);
            if (string.Equals(_activeKey, from, StringComparison.Ordinal))
                _activeKey = to;
        }
    }

    /// <summary>Delete all cache objects before Save so the .3dm does not carry warm sets.</summary>
    internal static void StripForSave(RhinoDoc doc)
    {
        if (doc is null) return;
        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        // Restore Working first so Save captures the real model, not a Seal peek.
        RestoreWorking(doc, session);
        InvalidateVault(session.ProjectId, doc);

        // Belt-and-suspenders: any leftover tagged objects.
        foreach (var obj in doc.Objects.GetObjectList(ObjectType.AnyObject).ToList())
        {
            if (obj.IsDeleted) continue;
            if (IsCacheObject(obj))
                doc.Objects.Delete(obj, quiet: true);
        }
    }

    internal static void InvalidateVault(string? vaultId, RhinoDoc? doc = null)
    {
        if (string.IsNullOrEmpty(vaultId)) return;
        SealWarmQueue.CancelAll(vaultId);
        var prefix = vaultId + "|";
        List<CacheSet> doomed;
        lock (Gate)
        {
            doomed = new List<CacheSet>();
            var remove = new List<string>();
            foreach (var kvp in ByKey)
            {
                if (!kvp.Key.StartsWith(prefix, StringComparison.Ordinal)) continue;
                doomed.Add(kvp.Value);
                remove.Add(kvp.Key);
            }
            foreach (var k in remove)
            {
                ByKey.Remove(k);
                Lru.Remove(k);
            }
            if (_activeKey is not null && _activeKey.StartsWith(prefix, StringComparison.Ordinal))
                _activeKey = null;
            _parkedWorkingVisibility = null;
        }

        var target = doc ?? RhinoDoc.ActiveDoc;
        if (target is null) return;
        foreach (var set in doomed)
            DeleteSet(target, set);
        var orphans = new List<Guid>();
        foreach (var obj in target.Objects.GetObjectList(ObjectType.AnyObject).ToList())
        {
            if (obj.IsDeleted) continue;
            if (!IsCacheObject(obj)) continue;
            orphans.Add(obj.Id);
            target.Objects.Delete(obj, quiet: true);
        }
        if (orphans.Count > 0)
            DocumentSession.ForDocument(target.RuntimeSerialNumber).DropEchoCacheIdentity(orphans);
    }

    internal static void InvalidateAll()
    {
        List<string> vaults;
        lock (Gate)
        {
            vaults = ByKey.Keys
                .Select(k =>
                {
                    var i = k.IndexOf('|');
                    return i > 0 ? k.Substring(0, i) : k;
                })
                .Distinct(StringComparer.Ordinal)
                .ToList();
        }
        foreach (var v in vaults)
            InvalidateVault(v);
    }

    private static void TouchLruUnlocked(string key)
    {
        Lru.Remove(key);
        Lru.AddFirst(key);
    }

    private static void EvictOverflowUnlocked(RhinoDoc doc, string? keepKey)
    {
        while (Lru.Count > MaxCachedRecords)
        {
            var last = Lru.Last?.Value;
            if (last is null) break;
            if (keepKey is not null && string.Equals(last, keepKey, StringComparison.Ordinal))
            {
                // Move keep to front and try next.
                Lru.RemoveLast();
                Lru.AddFirst(last);
                if (Lru.Count <= MaxCachedRecords) break;
                last = Lru.Last?.Value;
                if (last is null || string.Equals(last, keepKey, StringComparison.Ordinal))
                    break;
            }
            Lru.RemoveLast();
            if (!ByKey.TryGetValue(last!, out var set)) continue;
            ByKey.Remove(last!);
            if (string.Equals(_activeKey, last, StringComparison.Ordinal))
                _activeKey = null;
            DeleteSet(doc, set);
            OooLog.Debug($"OOO Seal cache LRU evict {last}");
        }
    }

    /// <summary>
    /// Snapshot-park every visible non-Echo, non-trace object (not only tracked GUIDs).
    /// Prevents ghost doubles when untracked Working stays visible beside Echo stage.
    /// </summary>
    private static void ParkWorkingIfNeeded(RhinoDoc doc, DocumentSession session)
    {
        lock (Gate)
        {
            if (_parkedWorkingVisibility is not null) return;
            _parkedWorkingVisibility = new Dictionary<Guid, bool>();
            _parkedGeomShapes = session.SnapshotGeomShapes();
        }

        foreach (var obj in doc.Objects.GetObjectList(ObjectType.AnyObject))
        {
            if (obj.IsDeleted) continue;
            if (IsCacheObject(obj)) continue;
            if (session.IsTraceGhost(obj.Id)) continue;
            var prior = obj.Attributes.Visible;
            lock (Gate) _parkedWorkingVisibility![obj.Id] = prior;
            if (!prior) continue;
            var attrs = obj.Attributes.Duplicate();
            attrs.Visible = false;
            doc.Objects.ModifyAttributes(obj, attrs, quiet: true);
        }
    }

    private static void HideActiveCache(RhinoDoc doc)
    {
        string? active;
        CacheSet? set;
        lock (Gate)
        {
            active = _activeKey;
            set = active is not null && ByKey.TryGetValue(active, out var s) ? s : null;
            _activeKey = null;
        }

        if (set is null) return;
        foreach (var id in set.Guids)
        {
            var obj = doc.Objects.FindId(id);
            if (obj is null || obj.IsDeleted) continue;
            var attrs = obj.Attributes.Duplicate();
            attrs.Visible = false;
            doc.Objects.ModifyAttributes(obj, attrs, quiet: true);
        }
    }

    private static void DeleteSet(RhinoDoc doc, CacheSet set)
    {
        var guids = set.Guids.ToList();
        using (DisableUndoRecording(doc))
        {
            foreach (var id in guids)
            {
                var obj = doc.Objects.FindId(id);
                if (obj is null || obj.IsDeleted) continue;
                doc.Objects.Delete(obj, quiet: true);
            }
        }

        // Activate had bound these Guids into the session as tracked objects. Deleting the doc
        // objects without dropping identity left "tracked but missing" Guids that the next
        // EndCommand recorded as removed nodes (live Working object vanished from later Lands).
        if (guids.Count > 0)
            DocumentSession.ForDocument(doc.RuntimeSerialNumber).DropEchoCacheIdentity(guids);

        set.Guids.Clear();
        set.NodeByGuid.Clear();
        set.GuidByNode.Clear();
        set.HashByNode.Clear();
        set.MatrixByNode.Clear();
    }

    private static Guid AddGeometryWithoutUndo(RhinoDoc doc, GeometryBase geo, ObjectAttributes attrs)
    {
        using (DisableUndoRecording(doc))
            return AddGeometry(doc, geo, attrs);
    }

    /// <summary>Echo cache must never enter Rhino Undo (Undo-at-Seal was mutating cache geometry).</summary>
    private static IDisposable DisableUndoRecording(RhinoDoc doc) => new UndoRecordingScope(doc);

    private sealed class UndoRecordingScope : IDisposable
    {
        private readonly RhinoDoc _doc;
        private readonly bool _prior;

        public UndoRecordingScope(RhinoDoc doc)
        {
            _doc = doc;
            _prior = doc.UndoRecordingEnabled;
            doc.UndoRecordingEnabled = false;
        }

        public void Dispose() => _doc.UndoRecordingEnabled = _prior;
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
}
