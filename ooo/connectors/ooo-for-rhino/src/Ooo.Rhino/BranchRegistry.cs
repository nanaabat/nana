using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ooo.Rhino;

/// <summary>
/// Local registry of timeline branches: parent line, fork point, and display name.
/// Core stores predecessor links; this is the family register for UI and inheritance.
/// </summary>
internal static class BranchRegistry
{
    /// <summary>ORWD proactive explore branch (tl_explore_* from main Now).</summary>
    internal const string KindExplore = "explore";

    /// <summary>Echo Knife: child sheet on same vault (tl_knife_*).</summary>
    internal const string KindKnife = "knife";

    private const string FileName = "branches.json";
    private static readonly object Gate = new();

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    internal sealed class Entry
    {
        [JsonPropertyName("project_id")] public string ProjectId { get; set; } = "";
        [JsonPropertyName("timeline_id")] public string TimelineId { get; set; } = "";
        [JsonPropertyName("parent_timeline_id")] public string? ParentTimelineId { get; set; }
        [JsonPropertyName("fork_record_id")] public string ForkRecordId { get; set; } = "";
        [JsonPropertyName("fork_label")] public string? ForkLabel { get; set; }
        [JsonPropertyName("display_name")] public string? DisplayName { get; set; }
        /// <summary>explore | merge_on_branch | merge_on_parent</summary>
        [JsonPropertyName("creation_mode")] public string? CreationMode { get; set; }
        [JsonPropertyName("parent_head_at_fork")] public string? ParentHeadAtFork { get; set; }
        [JsonPropertyName("status")] public string? Status { get; set; }
        [JsonPropertyName("merged_at_record")] public string? MergedAtRecord { get; set; }
        [JsonPropertyName("created_at")] public string CreatedAt { get; set; } = "";
    }

    internal static void Register(
        string projectId,
        string timelineId,
        string parentTimelineId,
        string forkRecordId,
        string? forkLabel,
        string? displayName = null,
        string? creationMode = null,
        string? parentHeadAtFork = null,
        string? kind = null)
    {
        if (string.IsNullOrEmpty(projectId) || string.IsNullOrEmpty(timelineId)) return;

        var parent = string.IsNullOrEmpty(parentTimelineId) ? TimelineFamily.RootTimelineId : parentTimelineId;
        var mode = !string.IsNullOrWhiteSpace(creationMode)
            ? creationMode.Trim()
            : (!string.IsNullOrWhiteSpace(kind) ? kind.Trim() : null);

        var all = LoadAll();
        all.RemoveAll(e =>
            string.Equals(e.ProjectId, projectId, StringComparison.Ordinal)
            && string.Equals(e.TimelineId, timelineId, StringComparison.Ordinal));

        all.Add(new Entry
        {
            ProjectId = projectId,
            TimelineId = timelineId,
            ParentTimelineId = parent,
            ForkRecordId = forkRecordId,
            ForkLabel = string.IsNullOrWhiteSpace(forkLabel) ? null : forkLabel,
            DisplayName = BranchNaming.Sanitize(displayName),
            CreationMode = string.IsNullOrWhiteSpace(mode) ? null : mode,
            ParentHeadAtFork = string.IsNullOrWhiteSpace(parentHeadAtFork) ? null : parentHeadAtFork,
            CreatedAt = DateTime.UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'"),
        });

        SaveAll(all);
    }

    internal static bool TryRename(string projectId, string timelineId, string displayName)
    {
        if (string.IsNullOrEmpty(projectId) || string.IsNullOrEmpty(timelineId)) return false;
        var clean = BranchNaming.Sanitize(displayName);
        if (clean is null) return false;

        var all = LoadAll();
        var entry = all.FirstOrDefault(e =>
            string.Equals(e.ProjectId, projectId, StringComparison.Ordinal)
            && string.Equals(e.TimelineId, timelineId, StringComparison.Ordinal));
        if (entry is null) return false;

        entry.DisplayName = clean;
        SaveAll(all);
        return true;
    }

    internal static bool EnsureDisplayName(string projectId, string timelineId, string displayName)
    {
        if (string.IsNullOrEmpty(projectId) || string.IsNullOrEmpty(timelineId)) return false;
        var clean = BranchNaming.Sanitize(displayName);
        if (clean is null) return false;

        var all = LoadAll();
        var entry = all.FirstOrDefault(e =>
            string.Equals(e.ProjectId, projectId, StringComparison.Ordinal)
            && string.Equals(e.TimelineId, timelineId, StringComparison.Ordinal));
        if (entry is null)
        {
            Register(projectId, timelineId, TimelineFamily.RootTimelineId, "", null, clean);
            return true;
        }

        if (!string.IsNullOrEmpty(entry.DisplayName)) return false;
        entry.DisplayName = clean;
        SaveAll(all);
        return true;
    }

    internal static Entry? TryGet(string projectId, string timelineId)
    {
        if (string.IsNullOrEmpty(projectId) || string.IsNullOrEmpty(timelineId)) return null;
        return LoadAll().FirstOrDefault(e =>
            string.Equals(e.ProjectId, projectId, StringComparison.Ordinal)
            && string.Equals(e.TimelineId, timelineId, StringComparison.Ordinal));
    }

    internal static IReadOnlyList<Entry> ForProject(string projectId) =>
        string.IsNullOrEmpty(projectId)
            ? Array.Empty<Entry>()
            : LoadAll().Where(e => string.Equals(e.ProjectId, projectId, StringComparison.Ordinal)).ToList();

    internal static bool IsMerged(string projectId, string timelineId)
    {
        var entry = TryGet(projectId, timelineId);
        return entry is not null
               && string.Equals(entry.Status, "merged", StringComparison.OrdinalIgnoreCase);
    }

    internal static void MarkMerged(string projectId, string childTimelineId, string parentHeadRecord)
    {
        if (string.IsNullOrEmpty(projectId) || string.IsNullOrEmpty(childTimelineId)) return;

        var all = LoadAll();
        var entry = all.FirstOrDefault(e =>
            string.Equals(e.ProjectId, projectId, StringComparison.Ordinal)
            && string.Equals(e.TimelineId, childTimelineId, StringComparison.Ordinal));
        if (entry is null) return;

        entry.Status = "merged";
        entry.MergedAtRecord = parentHeadRecord;
        SaveAll(all);
    }

    internal static IReadOnlyList<Entry> ActiveForProject(string projectId) =>
        ForProject(projectId)
            .Where(e => !string.Equals(e.Status, "merged", StringComparison.OrdinalIgnoreCase))
            .ToList();

    private static List<Entry> LoadAll()
    {
        var path = OooLocalStore.PathFor(FileName);
        if (!File.Exists(path)) return new List<Entry>();
        try
        {
            lock (Gate)
            {
                var json = File.ReadAllText(path);
                var list = JsonSerializer.Deserialize<List<Entry>>(json, JsonOptions) ?? new List<Entry>();
                foreach (var entry in list)
                {
                    if (string.IsNullOrEmpty(entry.ParentTimelineId)
                        && !TimelineFamily.IsRoot(entry.TimelineId))
                        entry.ParentTimelineId = TimelineFamily.RootTimelineId;
                }

                return list;
            }
        }
        catch
        {
            return new List<Entry>();
        }
    }

    private static void SaveAll(List<Entry> entries)
    {
        try
        {
            lock (Gate)
            {
                var path = OooLocalStore.PathFor(FileName);
                File.WriteAllText(path, JsonSerializer.Serialize(entries, JsonOptions));
            }
        }
        catch
        {
            // Best-effort metadata; branching still works via Core predecessors.
        }
    }
}
