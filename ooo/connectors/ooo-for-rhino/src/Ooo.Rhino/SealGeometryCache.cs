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

    /// <summary>EchoHistory Preview must not use transform scrub (immutable warm sets).</summary>
    internal const bool PreviewMayTransformScrub = false;

    private const int MaxCachedRecords = 20;

    private static readonly object Gate = new();
    private static readonly Dictionary<string, CacheSet> ByKey = new(StringComparer.Ordinal);
    private static readonly LinkedList<string> Lru = new();
    private static string? _activeKey;
    /// <summary>Guid → prior Visible before park (exact restore).</summary>
    private static Dictionary<Guid, bool>? _parkedWorkingVisibility;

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
        return AddGeometry(doc, geo, attrs);
    }

    /// <summary>
    /// Show cached geometry for <paramref name="recordId"/> (~0s). Parks Working if needed.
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
    /// B path: when content hashes match the <b>active cache set</b>, transform those hidden/active
    /// cache objects in place. Never touches Working (geometry hard lock).
    /// </summary>
    internal static bool TryTransformScrub(
        RhinoDoc doc,
        DocumentSession session,
        string recordId,
        out long elapsedMs)
    {
        elapsedMs = 0;
        // Hybrid API: Preview uses Activate-only immutable sets (prevents pose drift).
        if (!PreviewMayTransformScrub)
            return false;
        if (doc is null || string.IsNullOrEmpty(session.ProjectId) || string.IsNullOrEmpty(recordId))
            return false;
        if (!SelfLearnService.TryGetRecordSnapshot(session, session.ProjectId!, recordId, out var target)
            || target.Alive.Count == 0)
            return false;

        var sw = Stopwatch.StartNew();
        var vaultId = session.ProjectId!;

        // HARD LOCK: only transform an existing SealGeometryCache set.
        // Transforming Working in place used to misplace tip geometry during scrub.
        CacheSet? sourceSet = null;
        string? sourceKey = null;
        lock (Gate)
        {
            if (_activeKey is not null && ByKey.TryGetValue(_activeKey, out var active))
            {
                sourceSet = active;
                sourceKey = _activeKey;
            }
        }
        if (sourceSet is null || sourceSet.Guids.Count == 0)
            return false;

        var nodeToGuid = new Dictionary<string, Guid>(StringComparer.Ordinal);
        var hashByNode = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var kvp in sourceSet.GuidByNode)
            nodeToGuid[kvp.Key] = kvp.Value;
        foreach (var kvp in sourceSet.HashByNode)
            hashByNode[kvp.Key] = kvp.Value;

        // Every target alive node must exist with the same content hash.
        foreach (var kvp in target.Alive)
        {
            var nodeId = kvp.Key;
            var want = kvp.Value;
            if (!nodeToGuid.ContainsKey(nodeId)) return false;
            if (string.IsNullOrEmpty(want.ContentHash)) return false;
            if (!hashByNode.TryGetValue(nodeId, out var have)
                || !string.Equals(have, want.ContentHash, StringComparison.Ordinal))
                return false;
        }

        var newSet = new CacheSet();
        try
        {
            using (CaptureMute.Begin(session))
            {
                // Keep Working parked/hidden; only mutate cache objects below.
                ParkWorkingIfNeeded(doc, session);

                foreach (var kvp in sourceSet.GuidByNode)
                {
                    if (target.Alive.ContainsKey(kvp.Key)) continue;
                    var hideObj = doc.Objects.FindId(kvp.Value);
                    if (hideObj is null || hideObj.IsDeleted) continue;
                    if (!IsCacheObject(hideObj)) continue; // never hide/mutate Working here
                    var hideAttrs = hideObj.Attributes.Duplicate();
                    hideAttrs.Visible = false;
                    doc.Objects.ModifyAttributes(hideObj, hideAttrs, quiet: true);
                }

                foreach (var kvp in target.Alive)
                {
                    var nodeId = kvp.Key;
                    var want = kvp.Value;
                    var id = nodeToGuid[nodeId];
                    var obj = doc.Objects.FindId(id);
                    if (obj is null || obj.IsDeleted) return false;
                    // Refuse if this guid is not a cache object (Working protection).
                    if (!MayMutateGeometryForScrub(IsCacheObject(obj)))
                    {
                        OooLog.Debug(
                            $"OOO transform scrub refused Working object {id} (geometry hard lock)");
                        return false;
                    }

                    if (want.Matrix is { Length: 16 })
                    {
                        var current = ObjectRegistry.ObservedLogicalMatrix(session, obj);
                        var delta = RhinoTransformUtil.LandDeltaFromSession(current, want.Matrix, obj);
                        if (delta.IsValid && !delta.Equals(Transform.Identity))
                        {
                            var geo = obj.Geometry?.Duplicate();
                            if (geo is null) return false;
                            geo.Transform(delta);
                            // Same Replace(guid, geo, ignoreModes) overload as MistOpApply.
                            if (!doc.Objects.Replace(id, geo, true))
                                return false;
                            obj = doc.Objects.FindId(id);
                            if (obj is null) return false;
                        }
                    }

                    var attrs = obj.Attributes.Duplicate();
                    attrs.Visible = true;
                    attrs.SetUserString(UserKey, recordId);
                    attrs.SetUserString(MarkerKey, "1");
                    doc.Objects.ModifyAttributes(obj, attrs, quiet: true);

                    var matrix = want.Matrix is { Length: 16 }
                        ? want.Matrix
                        : ObjectRegistry.ObservedLogicalMatrix(session, obj);
                    session.SetObject(id, nodeId, matrix);
                    session.SetGeomShape(nodeId, want.ContentHash);

                    newSet.Guids.Add(id);
                    newSet.NodeByGuid[id] = nodeId;
                    newSet.GuidByNode[nodeId] = id;
                    newSet.HashByNode[nodeId] = want.ContentHash;
                    newSet.MatrixByNode[nodeId] = matrix;
                }

                var key = Key(vaultId, recordId);
                lock (Gate)
                {
                    // If we transformed the previous active set in place, drop the old key mapping.
                    if (sourceKey is not null && !string.Equals(sourceKey, key, StringComparison.Ordinal))
                        ByKey.Remove(sourceKey);
                    ByKey[key] = newSet;
                    _activeKey = key;
                    TouchLruUnlocked(key);
                    EvictOverflowUnlocked(doc, keepKey: key);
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
                ["path"] = "transform",
            });
            OooLog.Debug(
                $"OOO Seal transform scrub @ {BranchService.ShortRecordId(recordId)} in {elapsedMs}ms");
            return true;
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO Seal transform scrub failed: {ex.Message}");
            return false;
        }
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
    /// After a cold Land, tag visible tracked objects as this record's cache set (no duplicate).
    /// </summary>
    internal static void PromoteFromViewport(
        RhinoDoc doc,
        DocumentSession session,
        string recordId)
    {
        if (doc is null || string.IsNullOrEmpty(session.ProjectId) || string.IsNullOrEmpty(recordId))
            return;

        var vaultId = session.ProjectId!;
        var key = Key(vaultId, recordId);
        var set = new CacheSet();

        SelfLearnService.TryGetRecordSnapshot(session, vaultId, recordId, out var snap);

        foreach (var obj in doc.Objects.GetObjectList(ObjectType.AnyObject))
        {
            if (obj.IsDeleted || obj.Geometry is null) continue;
            if (session.IsTraceGhost(obj.Id)) continue;
            if (!session.TryGetObject(obj.Id, out var st) || string.IsNullOrEmpty(st.NodeId)) continue;

            var attrs = obj.Attributes.Duplicate();
            attrs.Visible = true;
            attrs.SetUserString(UserKey, recordId);
            attrs.SetUserString(MarkerKey, "1");
            doc.Objects.ModifyAttributes(obj, attrs, quiet: true);
            set.Guids.Add(obj.Id);
            set.NodeByGuid[obj.Id] = st.NodeId!;
            set.GuidByNode[st.NodeId!] = obj.Id;
            var matrix = ObjectRegistry.ObservedLogicalMatrix(session, obj);
            set.MatrixByNode[st.NodeId!] = matrix;
            if (snap?.Alive is not null
                && snap.Alive.TryGetValue(st.NodeId!, out var node)
                && !string.IsNullOrEmpty(node.ContentHash))
                set.HashByNode[st.NodeId!] = node.ContentHash;
            else if (session.TryGetGeomShape(st.NodeId!, out var h) && !string.IsNullOrEmpty(h))
                set.HashByNode[st.NodeId!] = h;
        }

        if (set.Guids.Count == 0) return;

        lock (Gate)
        {
            ByKey[key] = set;
            _activeKey = key;
            _parkedWorkingVisibility = null;
            TouchLruUnlocked(key);
            EvictOverflowUnlocked(doc, keepKey: key);
        }

        OooLog.Debug(
            $"OOO Seal cache promote @ {BranchService.ShortRecordId(recordId)} ({set.Guids.Count} objs)");
    }

    /// <summary>Restore parked Working visibility after leaving preview (Back to tip / Clear).</summary>
    internal static void RestoreWorking(RhinoDoc doc, DocumentSession session)
    {
        if (doc is null) return;
        using (CaptureMute.Begin(session))
        {
            HideActiveCache(doc);
            Dictionary<Guid, bool>? parked;
            lock (Gate)
            {
                parked = _parkedWorkingVisibility;
                _parkedWorkingVisibility = null;
                _activeKey = null;
            }

            if (parked is null || parked.Count == 0) return;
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
        foreach (var obj in target.Objects.GetObjectList(ObjectType.AnyObject).ToList())
        {
            if (obj.IsDeleted) continue;
            if (IsCacheObject(obj))
                target.Objects.Delete(obj, quiet: true);
        }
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
        foreach (var id in set.Guids.ToList())
        {
            var obj = doc.Objects.FindId(id);
            if (obj is null || obj.IsDeleted) continue;
            doc.Objects.Delete(obj, quiet: true);
        }
        set.Guids.Clear();
        set.NodeByGuid.Clear();
        set.GuidByNode.Clear();
        set.HashByNode.Clear();
        set.MatrixByNode.Clear();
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
