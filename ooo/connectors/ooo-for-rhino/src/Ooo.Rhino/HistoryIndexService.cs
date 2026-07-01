using System;
using System.Collections.Generic;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>Timeline index helpers — saved file vs unsaved head.</summary>
internal static class HistoryIndexService
{
    internal static Dictionary<string, int> BuildRecordIndex(HistoryResponse history)
    {
        var map = new Dictionary<string, int>(StringComparer.Ordinal);
        for (var i = 0; i < history.Entries.Length; i++)
            map[history.Entries[i].RecordId] = i;
        return map;
    }

    internal static int CountRecordsAfter(string? syncedRecordId, HistoryResponse history)
    {
        if (string.IsNullOrEmpty(syncedRecordId) || string.IsNullOrEmpty(history.TimelineHead))
            return 0;
        if (string.Equals(syncedRecordId, history.TimelineHead, StringComparison.Ordinal))
            return 0;

        var index = BuildRecordIndex(history);
        if (!index.TryGetValue(syncedRecordId, out var syncIdx))
            return 0;
        if (!index.TryGetValue(history.TimelineHead, out var headIdx))
            return 0;

        return Math.Max(0, headIdx - syncIdx);
    }

    /// <summary>Reconstruct when each node first appears so land can hide/show correctly.</summary>
    internal static void RebuildFirstSeenRecords(
        DocumentSession session,
        OooHttpClient client,
        HistoryResponse history)
    {
        if (string.IsNullOrEmpty(session.ProjectId)) return;

        var projectId = session.ProjectId;
        var nodeFirstSeen = new Dictionary<string, string>(StringComparer.Ordinal);

        foreach (var entry in history.Entries)
        {
            try
            {
                var entities = BranchLand.EntitiesForLand(client, session, entry.RecordId, out _);

                foreach (var entity in entities)
                {
                    if (entity.Removed) continue;
                    if (nodeFirstSeen.ContainsKey(entity.NodeId)) continue;
                    nodeFirstSeen[entity.NodeId] = entry.RecordId;
                }
            }
            catch
            {
                // skip unreadable record
            }
        }

        foreach (var guid in session.TrackedObjectIds)
        {
            if (!session.TryGetObject(guid, out var state)) continue;
            if (nodeFirstSeen.TryGetValue(state.NodeId, out var firstSeen))
                session.SetFirstSeenRecord(guid, firstSeen);
        }
    }
}
