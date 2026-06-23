using System;
using System.Collections.Generic;
using System.Linq;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>
/// Recursive parent/child timeline tree — same inheritance law at every generation.
/// </summary>
internal static class TimelineFamily
{
    internal const string RootTimelineId = "tl_main";

    internal static bool IsRoot(string timelineId) =>
        string.Equals(timelineId, RootTimelineId, StringComparison.Ordinal);

    /// <summary>Immediate parent timeline, or null for root.</summary>
    internal static string? ParentTimelineId(string projectId, string timelineId)
    {
        if (IsRoot(timelineId)) return null;

        var entry = BranchRegistry.TryGet(projectId, timelineId);
        if (entry is not null && !string.IsNullOrEmpty(entry.ParentTimelineId))
            return entry.ParentTimelineId;

        return RootTimelineId;
    }

    /// <summary>All ancestors nearest-first: immediate parent, then its parent, … ending at main.</summary>
    internal static IReadOnlyList<string> AncestorTimelines(string projectId, string timelineId)
    {
        var list = new List<string>();
        var current = timelineId;
        while (!IsRoot(current))
        {
            var parent = ParentTimelineId(projectId, current);
            if (parent is null || string.Equals(parent, current, StringComparison.Ordinal))
                break;
            list.Add(parent);
            current = parent;
        }

        return list;
    }

    internal static bool IsAncestor(string projectId, string descendantTimeline, string candidateAncestor)
    {
        if (IsRoot(descendantTimeline)) return false;
        if (IsRoot(candidateAncestor)) return true;

        foreach (var ancestor in AncestorTimelines(projectId, descendantTimeline))
        {
            if (string.Equals(ancestor, candidateAncestor, StringComparison.Ordinal))
                return true;
        }

        return false;
    }

    /// <summary>0 = main, 1 = child, 2 = grandchild, …</summary>
    internal static int Depth(string projectId, string timelineId)
    {
        var depth = 0;
        var current = timelineId;
        while (!IsRoot(current))
        {
            depth++;
            var parent = ParentTimelineId(projectId, current);
            if (parent is null || string.Equals(parent, current, StringComparison.Ordinal))
                break;
            current = parent;
        }

        return depth;
    }

    internal static string GenerationLabel(string projectId, string timelineId)
    {
        var d = Depth(projectId, timelineId);
        return d switch
        {
            0 => "main",
            1 => "child",
            2 => "grandchild",
            3 => "great-grandchild",
            _ => $"gen {d}",
        };
    }

    /// <summary>Depth-first tree order for UI (main first, then descendants).</summary>
    internal static IReadOnlyList<(string TimelineId, int Depth)> OrderedTree(
        string projectId,
        IEnumerable<string> knownTimelineIds)
    {
        var known = new HashSet<string>(knownTimelineIds, StringComparer.Ordinal);
        if (!known.Contains(RootTimelineId))
            known.Add(RootTimelineId);

        foreach (var entry in BranchRegistry.ForProject(projectId))
            known.Add(entry.TimelineId);

        var childrenByParent = new Dictionary<string, List<BranchRegistry.Entry>>(StringComparer.Ordinal);
        foreach (var entry in BranchRegistry.ForProject(projectId))
        {
            if (BranchRegistry.IsMerged(projectId, entry.TimelineId))
                continue;

            var parent = entry.ParentTimelineId;
            if (string.IsNullOrEmpty(parent))
                parent = RootTimelineId;
            if (!childrenByParent.TryGetValue(parent, out var list))
            {
                list = new List<BranchRegistry.Entry>();
                childrenByParent[parent] = list;
            }

            list.Add(entry);
        }

        foreach (var list in childrenByParent.Values)
            list.Sort((a, b) => string.Compare(
                a.DisplayName ?? a.TimelineId, b.DisplayName ?? b.TimelineId, StringComparison.Ordinal));

        var result = new List<(string, int)>();
        var visited = new HashSet<string>(StringComparer.Ordinal);

        void Walk(string id, int depth)
        {
            if (!visited.Add(id)) return;
            if (known.Contains(id))
                result.Add((id, depth));

            if (!childrenByParent.TryGetValue(id, out var kids)) return;
            foreach (var kid in kids)
                Walk(kid.TimelineId, depth + 1);
        }

        Walk(RootTimelineId, 0);

        foreach (var id in known.OrderBy(x => x, StringComparer.Ordinal))
        {
            if (!visited.Contains(id))
                result.Add((id, Depth(projectId, id)));
        }

        return result;
    }

    /// <summary>Which timeline owns this record in the active line's stitched history.</summary>
    internal static string OwnerTimelineForRecord(
        OooHttpClient client,
        string projectId,
        string activeTimelineId,
        string recordId)
    {
        try
        {
            var display = BranchHistory.LoadForDisplay(client, projectId, activeTimelineId);
            var entry = display.Entries.FirstOrDefault(e =>
                string.Equals(e.RecordId, recordId, StringComparison.Ordinal));
            if (entry is not null && !string.IsNullOrEmpty(entry.TimelineId))
                return entry.TimelineId;
        }
        catch
        {
            // fall through
        }

        var parent = ParentTimelineId(projectId, activeTimelineId);
        if (parent is not null)
            return OwnerTimelineForRecord(client, projectId, parent, recordId);

        return RootTimelineId;
    }

    internal static string ResolveForkPullTimeline(string projectId, string timelineId) =>
        ParentTimelineId(projectId, timelineId) ?? RootTimelineId;
}
