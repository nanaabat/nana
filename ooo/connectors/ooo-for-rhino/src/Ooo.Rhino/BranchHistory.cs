using System;
using System.Collections.Generic;
using System.Linq;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>
/// Stitched history for any timeline depth: parent prefix through fork + own suffix.
/// </summary>
internal static class BranchHistory
{
    internal static HistoryResponse LoadForDisplay(
        OooHttpClient client,
        string projectId,
        string timelineId)
    {
        var branchHist = client.GetHistoryAsync(projectId, timelineId).GetAwaiter().GetResult();

        if (TimelineFamily.IsRoot(timelineId))
            return branchHist;

        var forkEntry = BranchRegistry.TryGet(projectId, timelineId);
        if (forkEntry is null)
            return branchHist;

        if (branchHist.Entries.Any(e =>
                string.Equals(e.RecordId, forkEntry.ForkRecordId, StringComparison.Ordinal)))
            return branchHist;

        var parentId = TimelineFamily.ParentTimelineId(projectId, timelineId) ?? TimelineFamily.RootTimelineId;
        var parentHist = LoadForDisplay(client, projectId, parentId);
        return new HistoryResponse
        {
            Entries = Stitch(parentHist.Entries, branchHist.Entries, forkEntry.ForkRecordId, timelineId),
            TimelineHead = branchHist.TimelineHead,
        };
    }

    internal static HistoryEntry[] Stitch(
        IReadOnlyList<HistoryEntry> parent,
        IReadOnlyList<HistoryEntry> branch,
        string forkRecordId,
        string branchTimelineId)
    {
        var forkIdx = -1;
        for (var i = 0; i < parent.Count; i++)
        {
            if (string.Equals(parent[i].RecordId, forkRecordId, StringComparison.Ordinal))
            {
                forkIdx = i;
                break;
            }
        }

        var prefix = forkIdx >= 0 ? parent.Take(forkIdx + 1).ToList() : parent.ToList();
        var seen = new HashSet<string>(prefix.Select(e => e.RecordId), StringComparer.Ordinal);

        var branchOnly = branch
            .Where(e => string.Equals(e.TimelineId, branchTimelineId, StringComparison.Ordinal)
                        && !seen.Contains(e.RecordId))
            .ToList();

        return prefix.Concat(branchOnly).ToArray();
    }

    internal static int BranchOnlyCount(HistoryResponse history, string timelineId, string? forkRecordId)
    {
        if (TimelineFamily.IsRoot(timelineId))
            return 0;

        if (string.IsNullOrEmpty(forkRecordId))
            return history.Entries.Count(e =>
                string.Equals(e.TimelineId, timelineId, StringComparison.Ordinal));

        var pastFork = false;
        var sawFork = false;
        var count = 0;
        foreach (var e in history.Entries)
        {
            if (string.Equals(e.RecordId, forkRecordId, StringComparison.Ordinal))
            {
                pastFork = true;
                sawFork = true;
            }
            else if (pastFork && string.Equals(e.TimelineId, timelineId, StringComparison.Ordinal))
                count++;
        }

        if (!sawFork && !TimelineFamily.IsRoot(timelineId))
        {
            return history.Entries.Count(e =>
                string.Equals(e.TimelineId, timelineId, StringComparison.Ordinal));
        }

        return count;
    }
}
