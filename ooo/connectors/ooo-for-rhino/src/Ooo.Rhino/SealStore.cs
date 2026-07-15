using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ooo.Rhino;

/// <summary>
/// Echo Seal: named milestones on moments (local register). Does not stop continuous capture.
/// Core Marker API can replace this later; Phase A keeps seals durable on this machine.
/// </summary>
internal static class SealStore
{
    private const string FileName = "seals.json";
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
        [JsonPropertyName("record_id")] public string RecordId { get; set; } = "";
        [JsonPropertyName("name")] public string Name { get; set; } = "";
        [JsonPropertyName("sealed_at")] public string SealedAt { get; set; } = "";
    }

    internal static string? SanitizeName(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        var s = raw.Trim();
        if (s.Length > 80) s = s.Substring(0, 80).Trim();
        return s.Length == 0 ? null : s;
    }

    internal static Entry? Upsert(
        string projectId,
        string timelineId,
        string recordId,
        string name)
    {
        var clean = SanitizeName(name);
        if (string.IsNullOrEmpty(projectId)
            || string.IsNullOrEmpty(recordId)
            || clean is null)
            return null;

        var tl = string.IsNullOrEmpty(timelineId) ? "tl_main" : timelineId;
        lock (Gate)
        {
            var all = LoadAll();
            all.RemoveAll(e =>
                string.Equals(e.ProjectId, projectId, StringComparison.Ordinal)
                && string.Equals(e.RecordId, recordId, StringComparison.Ordinal));

            var entry = new Entry
            {
                ProjectId = projectId,
                TimelineId = tl,
                RecordId = recordId,
                Name = clean,
                SealedAt = DateTime.UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'"),
            };
            all.Add(entry);
            SaveAll(all);
            return entry;
        }
    }

    internal static bool TryGet(string projectId, string recordId, out Entry entry)
    {
        entry = null!;
        if (string.IsNullOrEmpty(projectId) || string.IsNullOrEmpty(recordId)) return false;
        lock (Gate)
        {
            entry = LoadAll().FirstOrDefault(e =>
                string.Equals(e.ProjectId, projectId, StringComparison.Ordinal)
                && string.Equals(e.RecordId, recordId, StringComparison.Ordinal))!;
            return entry is not null;
        }
    }

    internal static string? NameFor(string projectId, string recordId) =>
        TryGet(projectId, recordId, out var e) ? e.Name : null;

    internal static IReadOnlyList<Entry> ForProject(string projectId)
    {
        if (string.IsNullOrEmpty(projectId)) return Array.Empty<Entry>();
        lock (Gate)
        {
            return LoadAll()
                .Where(e => string.Equals(e.ProjectId, projectId, StringComparison.Ordinal))
                .OrderBy(e => e.SealedAt, StringComparer.Ordinal)
                .ToList();
        }
    }

    internal static bool Remove(string projectId, string recordId)
    {
        if (string.IsNullOrEmpty(projectId) || string.IsNullOrEmpty(recordId)) return false;
        lock (Gate)
        {
            var all = LoadAll();
            var n = all.RemoveAll(e =>
                string.Equals(e.ProjectId, projectId, StringComparison.Ordinal)
                && string.Equals(e.RecordId, recordId, StringComparison.Ordinal));
            if (n == 0) return false;
            SaveAll(all);
            return true;
        }
    }

    private static List<Entry> LoadAll()
    {
        try
        {
            var path = OooLocalStore.PathFor(FileName);
            if (!File.Exists(path)) return new List<Entry>();
            var json = File.ReadAllText(path);
            return JsonSerializer.Deserialize<List<Entry>>(json, JsonOptions) ?? new List<Entry>();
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
            var path = OooLocalStore.PathFor(FileName);
            File.WriteAllText(path, JsonSerializer.Serialize(entries, JsonOptions));
        }
        catch
        {
            // Best-effort; Seal is UX metadata.
        }
    }
}
