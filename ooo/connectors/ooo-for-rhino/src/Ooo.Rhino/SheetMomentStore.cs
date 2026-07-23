using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ooo.Rhino;

/// <summary>
/// Local map of Core/local record_id → sheet_id so History Moments can stay sheet-scoped
/// even when Core history is still vault-wide.
/// </summary>
internal static class SheetMomentStore
{
    private const string FileName = "sheet-moments.json";
    private static readonly object Gate = new();

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    internal sealed class Entry
    {
        [JsonPropertyName("project_id")] public string ProjectId { get; set; } = "";
        [JsonPropertyName("record_id")] public string RecordId { get; set; } = "";
        [JsonPropertyName("sheet_id")] public string SheetId { get; set; } = "";
    }

    internal static void Remember(string projectId, string recordId, string sheetId)
    {
        if (string.IsNullOrWhiteSpace(projectId)
            || string.IsNullOrWhiteSpace(recordId)
            || string.IsNullOrWhiteSpace(sheetId))
            return;

        lock (Gate)
        {
            var all = LoadAll();
            all.RemoveAll(e =>
                string.Equals(e.ProjectId, projectId, StringComparison.Ordinal)
                && string.Equals(e.RecordId, recordId, StringComparison.Ordinal));
            all.Add(new Entry
            {
                ProjectId = projectId,
                RecordId = recordId,
                SheetId = sheetId,
            });
            SaveAll(all);
        }
    }

    internal static bool TryGetSheetId(string projectId, string recordId, out string? sheetId)
    {
        sheetId = null;
        if (string.IsNullOrWhiteSpace(projectId) || string.IsNullOrWhiteSpace(recordId))
            return false;
        lock (Gate)
        {
            var hit = LoadAll().FirstOrDefault(e =>
                string.Equals(e.ProjectId, projectId, StringComparison.Ordinal)
                && string.Equals(e.RecordId, recordId, StringComparison.Ordinal));
            if (hit is null) return false;
            sheetId = hit.SheetId;
            return !string.IsNullOrWhiteSpace(sheetId);
        }
    }

    internal static void RemapRecord(string projectId, string fromRecordId, string toRecordId)
    {
        if (string.IsNullOrWhiteSpace(projectId)
            || string.IsNullOrWhiteSpace(fromRecordId)
            || string.IsNullOrWhiteSpace(toRecordId)
            || string.Equals(fromRecordId, toRecordId, StringComparison.Ordinal))
            return;

        lock (Gate)
        {
            var all = LoadAll();
            var changed = false;
            foreach (var e in all)
            {
                if (!string.Equals(e.ProjectId, projectId, StringComparison.Ordinal)) continue;
                if (!string.Equals(e.RecordId, fromRecordId, StringComparison.Ordinal)) continue;
                e.RecordId = toRecordId;
                changed = true;
            }

            if (!changed) return;
            // Drop duplicates after remap.
            all = all
                .GroupBy(e => (e.ProjectId, e.RecordId), (k, g) => g.Last())
                .ToList();
            SaveAll(all);
        }
    }

    internal static void RemapSheetId(string projectId, string fromSheetId, string toSheetId)
    {
        if (string.IsNullOrWhiteSpace(projectId)
            || string.IsNullOrWhiteSpace(fromSheetId)
            || string.IsNullOrWhiteSpace(toSheetId)
            || string.Equals(fromSheetId, toSheetId, StringComparison.OrdinalIgnoreCase))
            return;

        lock (Gate)
        {
            var all = LoadAll();
            var changed = false;
            foreach (var e in all)
            {
                if (!string.Equals(e.ProjectId, projectId, StringComparison.Ordinal)) continue;
                if (!string.Equals(e.SheetId, fromSheetId, StringComparison.OrdinalIgnoreCase))
                    continue;
                e.SheetId = toSheetId;
                changed = true;
            }

            if (changed) SaveAll(all);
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
            // Best-effort UX index.
        }
    }
}
