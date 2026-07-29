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
/// Unbounded in-doc Seal/Moment geometry cache for ~0s scrub.
/// Warm sets are hidden objects tagged by record id; travel show/hides — no Purge+Add when warm.
/// Invalidate on Connect / sheet change / Knife / Zip (not for size).
/// </summary>
internal static class SealGeometryCache
{
    private const string UserKey = "ooo_seal_cache_record";

    private static readonly object Gate = new();
    private static readonly Dictionary<string, CacheSet> ByKey = new(StringComparer.Ordinal);
    private static string? _activeKey;
    private static HashSet<Guid>? _parkedWorking;

    private sealed class CacheSet
    {
        public HashSet<Guid> Guids { get; } = new();
        public Dictionary<Guid, string> NodeByGuid { get; } = new();
    }

    private static string Key(string vaultId, string recordId) =>
        vaultId + "|" + recordId;

    internal static bool IsCacheObject(RhinoObject obj)
    {
        if (obj is null) return false;
        return obj.Attributes.GetUserString(UserKey) is { Length: > 0 };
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
        }

        try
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
                doc.Objects.ModifyAttributes(obj, attrs, quiet: true);

                if (set.NodeByGuid.TryGetValue(id, out var node) && !string.IsNullOrEmpty(node))
                {
                    var matrix = ObjectRegistry.ObservedLogicalMatrix(session, obj);
                    session.SetObject(id, node, matrix);
                }
            }

            lock (Gate) _activeKey = key;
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

            doc.Views.Redraw();
            sw.Stop();
            elapsedMs = sw.ElapsedMilliseconds;
            EsiPlatformClient.EmitFireAndForget("land.seal_swap_ms", new Dictionary<string, object>
            {
                ["vault_id"] = vaultId,
                ["record_id"] = recordId,
                ["ms"] = elapsedMs,
                ["objects"] = set.Guids.Count,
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
    /// After a cold Land, tag visible tracked objects as this record's cache set (no duplicate).
    /// Next travel can show/hide them instead of Purge+Add.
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

        foreach (var obj in doc.Objects.GetObjectList(ObjectType.AnyObject))
        {
            if (obj.IsDeleted || obj.Geometry is null) continue;
            if (session.IsTraceGhost(obj.Id)) continue;
            if (!session.TryGetObject(obj.Id, out var st) || string.IsNullOrEmpty(st.NodeId)) continue;

            var attrs = obj.Attributes.Duplicate();
            attrs.Visible = true;
            attrs.SetUserString(UserKey, recordId);
            doc.Objects.ModifyAttributes(obj, attrs, quiet: true);
            set.Guids.Add(obj.Id);
            set.NodeByGuid[obj.Id] = st.NodeId!;
        }

        if (set.Guids.Count == 0) return;

        lock (Gate)
        {
            // Drop prior guid list for this tip (objects may have been replaced by Land).
            ByKey[key] = set;
            _activeKey = key;
            _parkedWorking = null;
        }

        OooLog.Debug(
            $"OOO Seal cache promote @ {BranchService.ShortRecordId(recordId)} ({set.Guids.Count} objs)");
    }

    /// <summary>Restore parked Working objects after leaving preview (Back to tip / CloseSealOpen).</summary>
    internal static void RestoreWorking(RhinoDoc doc, DocumentSession session)
    {
        if (doc is null) return;
        HideActiveCache(doc);
        HashSet<Guid>? parked;
        lock (Gate)
        {
            parked = _parkedWorking;
            _parkedWorking = null;
            _activeKey = null;
        }

        if (parked is null || parked.Count == 0) return;
        foreach (var id in parked)
        {
            var obj = doc.Objects.FindId(id);
            if (obj is null || obj.IsDeleted) continue;
            var attrs = obj.Attributes.Duplicate();
            attrs.Visible = true;
            doc.Objects.ModifyAttributes(obj, attrs, quiet: true);
        }

        doc.Views.Redraw();
    }

    internal static void InvalidateVault(string? vaultId, RhinoDoc? doc = null)
    {
        if (string.IsNullOrEmpty(vaultId)) return;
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
            foreach (var k in remove) ByKey.Remove(k);
            if (_activeKey is not null && _activeKey.StartsWith(prefix, StringComparison.Ordinal))
                _activeKey = null;
            _parkedWorking = null;
        }

        var target = doc ?? RhinoDoc.ActiveDoc;
        if (target is null) return;
        foreach (var set in doomed)
            DeleteSet(target, set);
        foreach (var obj in target.Objects.GetObjectList(ObjectType.AnyObject).ToList())
        {
            if (obj.IsDeleted) continue;
            if (obj.Attributes.GetUserString(UserKey) is { Length: > 0 })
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

    private static void ParkWorkingIfNeeded(RhinoDoc doc, DocumentSession session)
    {
        lock (Gate)
        {
            if (_parkedWorking is not null) return;
            _parkedWorking = new HashSet<Guid>();
        }

        foreach (var id in session.TrackedObjectIds.ToList())
        {
            var obj = doc.Objects.FindId(id);
            if (obj is null || obj.IsDeleted) continue;
            if (IsCacheObject(obj)) continue;
            if (session.IsTraceGhost(id)) continue;
            var attrs = obj.Attributes.Duplicate();
            if (!attrs.Visible) continue;
            attrs.Visible = false;
            doc.Objects.ModifyAttributes(obj, attrs, quiet: true);
            lock (Gate) _parkedWorking!.Add(id);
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
    }
}
