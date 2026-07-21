using System;
using System.Collections.Generic;
using System.Linq;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>
/// Moments that led to a Seal tip: after the previous Seal on the same timeline,
/// through and including this tip. Selecting any of these must Land geometry (Law 3.6).
/// </summary>
internal static class SealSpan
{
    /// <summary>Record ids in span order (timeline order, oldest → tip).</summary>
    internal static IReadOnlyList<string> RecordIdsLeadingToTip(
        string projectId,
        string tipRecordId,
        IReadOnlyList<HistoryEntry> entries)
    {
        if (string.IsNullOrEmpty(projectId) || string.IsNullOrEmpty(tipRecordId)
            || entries is null || entries.Count == 0)
            return string.IsNullOrEmpty(tipRecordId)
                ? Array.Empty<string>()
                : new[] { tipRecordId };

        var chron = entries
            .OrderBy(e => e.Timestamp ?? "", StringComparer.Ordinal)
            .ThenBy(e => e.RecordId, StringComparer.Ordinal)
            .ToList();

        var tipIdx = chron.FindIndex(e =>
            string.Equals(e.RecordId, tipRecordId, StringComparison.Ordinal));
        if (tipIdx < 0)
            return new[] { tipRecordId };

        var tipTl = string.IsNullOrEmpty(chron[tipIdx].TimelineId)
            ? "tl_main"
            : chron[tipIdx].TimelineId;

        var sealTips = new HashSet<string>(
            SealStore.ForProject(projectId)
                .Where(s =>
                {
                    var tl = string.IsNullOrEmpty(s.TimelineId) ? "tl_main" : s.TimelineId;
                    return string.Equals(tl, tipTl, StringComparison.Ordinal);
                })
                .Select(s => s.RecordId),
            StringComparer.Ordinal);

        var start = 0;
        for (var i = tipIdx - 1; i >= 0; i--)
        {
            var e = chron[i];
            var tl = string.IsNullOrEmpty(e.TimelineId) ? "tl_main" : e.TimelineId;
            if (!string.Equals(tl, tipTl, StringComparison.Ordinal)) continue;
            if (sealTips.Contains(e.RecordId)
                && !string.Equals(e.RecordId, tipRecordId, StringComparison.Ordinal))
            {
                start = i + 1;
                break;
            }
        }

        var span = new List<string>();
        for (var i = start; i <= tipIdx; i++)
        {
            var e = chron[i];
            var tl = string.IsNullOrEmpty(e.TimelineId) ? "tl_main" : e.TimelineId;
            if (!string.Equals(tl, tipTl, StringComparison.Ordinal)) continue;
            span.Add(e.RecordId);
        }

        return span.Count > 0 ? span : new[] { tipRecordId };
    }

    internal static bool IsInSpan(IReadOnlyList<string> span, string recordId) =>
        span.Any(id => string.Equals(id, recordId, StringComparison.Ordinal));

    /// <summary>
    /// Unsealed working span: moments after the latest Seal on this timeline through tip
    /// (or the full timeline when there is no Seal yet).
    /// </summary>
    internal static IReadOnlyList<string> RecordIdsUnsealedWorking(
        string projectId,
        string timelineId,
        string tipRecordId,
        IReadOnlyList<HistoryEntry> entries)
    {
        if (string.IsNullOrEmpty(projectId) || string.IsNullOrEmpty(tipRecordId)
            || entries is null || entries.Count == 0)
            return string.IsNullOrEmpty(tipRecordId)
                ? Array.Empty<string>()
                : new[] { tipRecordId };

        var tl = string.IsNullOrEmpty(timelineId) ? "tl_main" : timelineId;
        var chron = entries
            .OrderBy(e => e.Timestamp ?? "", StringComparer.Ordinal)
            .ThenBy(e => e.RecordId, StringComparer.Ordinal)
            .ToList();

        var tipIdx = chron.FindIndex(e =>
            string.Equals(e.RecordId, tipRecordId, StringComparison.Ordinal));
        if (tipIdx < 0)
            return new[] { tipRecordId };

        var sealTips = new HashSet<string>(
            SealStore.ForProject(projectId)
                .Where(s =>
                {
                    var stl = string.IsNullOrEmpty(s.TimelineId) ? "tl_main" : s.TimelineId;
                    return string.Equals(stl, tl, StringComparison.Ordinal);
                })
                .Select(s => s.RecordId),
            StringComparer.Ordinal);

        var start = 0;
        for (var i = tipIdx; i >= 0; i--)
        {
            var e = chron[i];
            var etl = string.IsNullOrEmpty(e.TimelineId) ? "tl_main" : e.TimelineId;
            if (!string.Equals(etl, tl, StringComparison.Ordinal)) continue;
            if (sealTips.Contains(e.RecordId))
            {
                start = i + 1;
                break;
            }
        }

        if (start > tipIdx)
            return Array.Empty<string>();

        var span = new List<string>();
        for (var i = start; i <= tipIdx; i++)
        {
            var e = chron[i];
            var etl = string.IsNullOrEmpty(e.TimelineId) ? "tl_main" : e.TimelineId;
            if (!string.Equals(etl, tl, StringComparison.Ordinal)) continue;
            span.Add(e.RecordId);
        }

        return span;
    }
}
