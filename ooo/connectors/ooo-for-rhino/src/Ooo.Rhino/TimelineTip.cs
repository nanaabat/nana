using System;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>
/// Keep the session tip coherent with Core without regressing a just-submitted head.
/// A stale History refresh used to rewind TimelineHead and force ADR-006 concurrent forks.
/// </summary>
internal static class TimelineTip
{
    /// <summary>
    /// Merge Core history tip into the session tip. Never move the session tip backward
    /// when the local head is ahead (in-flight submit / journal) or missing from Core yet.
    /// </summary>
    public static string? MergeAfterRefresh(string? sessionHead, HistoryResponse history)
    {
        var coreHead = history.TimelineHead;
        if (string.IsNullOrWhiteSpace(sessionHead)) return coreHead;
        if (string.IsNullOrWhiteSpace(coreHead)) return sessionHead;

        if (string.Equals(sessionHead, coreHead, StringComparison.Ordinal))
            return sessionHead;

        // Local journal ids are ahead of Core until flush remaps them.
        if (sessionHead!.StartsWith("rec_local_", StringComparison.Ordinal))
            return sessionHead;

        var entries = history.Entries ?? Array.Empty<HistoryEntry>();
        var sessionIdx = IndexOf(entries, sessionHead);
        var coreIdx = IndexOf(entries, coreHead!);

        // Just submitted: Core list may not include it yet. Keep local tip.
        if (sessionIdx < 0)
            return sessionHead;

        // Core tip is strictly ahead (teammate / other instance): advance.
        if (coreIdx > sessionIdx)
            return coreHead;

        // Same generation or Core behind a race: keep session tip.
        return sessionHead;
    }

    private static int IndexOf(HistoryEntry[] entries, string recordId)
    {
        for (var i = 0; i < entries.Length; i++)
        {
            if (string.Equals(entries[i].RecordId, recordId, StringComparison.Ordinal))
                return i;
        }
        return -1;
    }
}
