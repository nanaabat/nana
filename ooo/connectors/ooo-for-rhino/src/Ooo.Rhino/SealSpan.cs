using System;
using System.Collections.Generic;
using System.Linq;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Moments that led to a Seal tip: after the previous Seal on the same timeline,
/// through and including this tip. Selecting any of these must Land geometry (Law 3.6).
/// When sheet-scoped, only Seals on the active sheet bound the span (ADR-016).
/// </summary>
internal static class SealSpan
{
    /// <summary>Record ids in span order (timeline order, oldest → tip).</summary>
    internal static IReadOnlyList<string> RecordIdsLeadingToTip(
        string projectId,
        string tipRecordId,
        IReadOnlyList<HistoryEntry> entries,
        bool sheetScoped = false,
        DocumentSession? session = null,
        RhinoDoc? doc = null)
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

        var sealTips = SealTipIds(projectId, tipTl, sheetScoped, session, doc);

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
    /// (or the full timeline when there is no Seal yet). Sheet-scoped when session is set.
    /// </summary>
    internal static IReadOnlyList<string> RecordIdsUnsealedWorking(
        string projectId,
        string timelineId,
        string tipRecordId,
        IReadOnlyList<HistoryEntry> entries,
        bool sheetScoped = false,
        DocumentSession? session = null,
        RhinoDoc? doc = null)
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

        var sealTips = SealTipIds(projectId, tl, sheetScoped, session, doc);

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

        // NewSheet with no seals yet: start after the vault tip that existed at bind.
        if (start == 0
            && sheetScoped
            && session is not null
            && !string.IsNullOrWhiteSpace(session.SheetHistoryExclusiveAfter))
        {
            var boundIdx = chron.FindIndex(e =>
                string.Equals(e.RecordId, session.SheetHistoryExclusiveAfter, StringComparison.Ordinal));
            if (boundIdx >= 0)
                start = boundIdx + 1;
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

    private static HashSet<string> SealTipIds(
        string projectId,
        string timelineId,
        bool sheetScoped,
        DocumentSession? session,
        RhinoDoc? doc)
    {
        IEnumerable<SealStore.Entry> seals = sheetScoped && session is not null
            ? EchoSheetScope.SealsForActiveSheet(session, doc)
            : SealStore.ForProject(projectId);

        return new HashSet<string>(
            seals
                .Where(s =>
                {
                    var stl = string.IsNullOrEmpty(s.TimelineId) ? "tl_main" : s.TimelineId;
                    return string.Equals(stl, timelineId, StringComparison.Ordinal);
                })
                .Select(s => s.RecordId),
            StringComparer.Ordinal);
    }
}
