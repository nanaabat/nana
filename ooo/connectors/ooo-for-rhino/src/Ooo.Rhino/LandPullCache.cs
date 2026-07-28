using System;
using System.Collections.Generic;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>
/// In-memory pull-configuration cache so Seal→Seal Land can skip Core RTT
/// after Idle warm (or a prior Land of the same tip).
/// </summary>
internal static class LandPullCache
{
    private static readonly object Gate = new();
    private static readonly Dictionary<string, CacheEntry> ByKey = new(StringComparer.Ordinal);
    private static readonly TimeSpan Ttl = TimeSpan.FromMinutes(30);
    private const int MaxEntries = 48;

    private sealed class CacheEntry
    {
        public SpatialEntityDto[] Entities { get; set; } = Array.Empty<SpatialEntityDto>();
        public DateTime Utc { get; set; }
    }

    internal static string Key(string vaultId, string recordId, string timelineId) =>
        vaultId + "|" + recordId + "|" + timelineId;

    internal static bool TryGet(
        string vaultId,
        string recordId,
        string timelineId,
        out SpatialEntityDto[] entities)
    {
        entities = Array.Empty<SpatialEntityDto>();
        var key = Key(vaultId, recordId, timelineId);
        lock (Gate)
        {
            if (!ByKey.TryGetValue(key, out var hit)) return false;
            if (DateTime.UtcNow - hit.Utc > Ttl)
            {
                ByKey.Remove(key);
                return false;
            }

            entities = hit.Entities;
            return true;
        }
    }

    internal static void Put(
        string vaultId,
        string recordId,
        string timelineId,
        SpatialEntityDto[] entities)
    {
        if (string.IsNullOrEmpty(vaultId)
            || string.IsNullOrEmpty(recordId)
            || entities is null)
            return;

        var key = Key(vaultId, recordId, timelineId);
        lock (Gate)
        {
            ByKey[key] = new CacheEntry
            {
                Entities = entities,
                Utc = DateTime.UtcNow,
            };
            TrimUnlocked();
        }
    }

    internal static void Prefetch(
        OooHttpClient client,
        DocumentSession session,
        string recordId)
    {
        if (client is null
            || string.IsNullOrEmpty(session.ProjectId)
            || string.IsNullOrWhiteSpace(recordId))
            return;

        try
        {
            var vaultId = session.ProjectId!;
            var resolved = IdRemapStore.ResolveRecord(vaultId, recordId);
            var pullTimeline = BranchLand.ResolvePullTimeline(client, session, resolved);
            if (TryGet(vaultId, resolved, pullTimeline, out _))
                return;

            // EntitiesForLand caches the final (fork-merged) set.
            var entities = BranchLand.EntitiesForLand(client, session, resolved, out pullTimeline);
            if (!string.Equals(resolved, recordId, StringComparison.Ordinal))
                Put(vaultId, recordId, pullTimeline, entities);
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO Land pull warm skipped: {ex.Message}");
        }
    }

    private static void TrimUnlocked()
    {
        if (ByKey.Count <= MaxEntries) return;
        var stale = new List<string>();
        foreach (var kvp in ByKey)
        {
            if (DateTime.UtcNow - kvp.Value.Utc > Ttl)
                stale.Add(kvp.Key);
        }
        foreach (var k in stale)
            ByKey.Remove(k);

        while (ByKey.Count > MaxEntries)
        {
            string? oldestKey = null;
            var oldest = DateTime.MaxValue;
            foreach (var kvp in ByKey)
            {
                if (kvp.Value.Utc < oldest)
                {
                    oldest = kvp.Value.Utc;
                    oldestKey = kvp.Key;
                }
            }
            if (oldestKey is null) break;
            ByKey.Remove(oldestKey);
        }
    }
}
