using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ooo.Rhino;

/// <summary>
/// A per-machine index of OOO sessions, so history is recoverable even when the file binding is lost:
///   • crash → reopen as Untitled (no path, no sidecar) — the journal still knows the project;
///   • a saved file whose sidecar anchor was deleted or whose location changed;
///   • "I forget which project this work went to."
/// Append-only JSONL; readers keep the most recent entry per project. The journal never holds geometry —
/// only pointers (project id + endpoint + last-known doc) — so it is cheap and privacy-light.
/// </summary>
internal static class SessionJournal
{
    private const string FileName = "sessions.jsonl";
    private static readonly object Gate = new();

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    internal sealed class Entry
    {
        [JsonPropertyName("project_id")] public string ProjectId { get; set; } = "";
        [JsonPropertyName("endpoint")] public string Endpoint { get; set; } = "";
        [JsonPropertyName("doc_name")] public string DocName { get; set; } = "";
        [JsonPropertyName("doc_path")] public string? DocPath { get; set; }
        [JsonPropertyName("doc_uid")] public string? DocUid { get; set; }
        [JsonPropertyName("timeline_head")] public string? TimelineHead { get; set; }
        [JsonPropertyName("record_count")] public int RecordCount { get; set; }
        [JsonPropertyName("local_snapshot_count")] public int LocalSnapshotCount { get; set; }
        [JsonPropertyName("geometry_recoverable")] public bool GeometryRecoverable { get; set; }
        [JsonPropertyName("updated_at")] public string UpdatedAt { get; set; } = "";
        [JsonPropertyName("closed_cleanly")] public bool ClosedCleanly { get; set; }
        /// <summary>Last tip soft-sealed after an unclean exit (crash). Avoids double auto-seal.</summary>
        [JsonPropertyName("auto_sealed_record_id")] public string? AutoSealedRecordId { get; set; }
    }

    internal static void Record(Entry entry)
    {
        if (string.IsNullOrWhiteSpace(entry.ProjectId)) return;
        if (SandboxGuard.IsSandbox(entry.ProjectId)) return; // never journal sandbox experiments
        entry.UpdatedAt = DateTime.UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'");

        try
        {
            lock (Gate)
            {
                var line = JsonSerializer.Serialize(entry, JsonOptions);
                File.AppendAllText(OooLocalStore.PathFor(FileName), line + Environment.NewLine);
            }
        }
        catch
        {
            // Journaling is best-effort; never let it interfere with the session.
        }
    }

    /// <summary>Append an updated row after each capture while connected.</summary>
    internal static void TouchAfterRecord(
        string projectId,
        string? timelineHead,
        int localSnapshotCount,
        bool geometryRecoverable)
    {
        if (string.IsNullOrWhiteSpace(projectId)) return;
        if (SandboxGuard.IsSandbox(projectId)) return;

        var recent = ReadRecent(50).FirstOrDefault(e =>
            string.Equals(e.ProjectId, projectId, StringComparison.Ordinal));

        var entry = recent is null
            ? new Entry { ProjectId = projectId }
            : new Entry
            {
                ProjectId = projectId,
                Endpoint = recent.Endpoint,
                DocName = recent.DocName,
                DocPath = recent.DocPath,
                DocUid = recent.DocUid,
                RecordCount = recent.RecordCount,
                LocalSnapshotCount = recent.LocalSnapshotCount,
                GeometryRecoverable = recent.GeometryRecoverable,
                AutoSealedRecordId = recent.AutoSealedRecordId,
            };

        if (!string.IsNullOrWhiteSpace(timelineHead))
            entry.TimelineHead = timelineHead;
        entry.RecordCount = Math.Max(entry.RecordCount + 1, localSnapshotCount);
        entry.LocalSnapshotCount = localSnapshotCount;
        entry.GeometryRecoverable = geometryRecoverable;
        entry.ClosedCleanly = false;
        Record(entry);
    }

    /// <summary>Most recent entry per project, newest first.</summary>
    internal static IReadOnlyList<Entry> ReadRecent(int max = 25)
    {
        var path = OooLocalStore.PathFor(FileName);
        if (!File.Exists(path)) return Array.Empty<Entry>();

        var latest = new Dictionary<string, Entry>(StringComparer.Ordinal);
        try
        {
            lock (Gate)
            {
                foreach (var line in File.ReadAllLines(path))
                {
                    if (string.IsNullOrWhiteSpace(line)) continue;
                    Entry? e;
                    try { e = JsonSerializer.Deserialize<Entry>(line, JsonOptions); }
                    catch { continue; }
                    if (e is null || string.IsNullOrWhiteSpace(e.ProjectId)) continue;
                    latest[e.ProjectId] = e; // last line wins
                }
            }
        }
        catch
        {
            return Array.Empty<Entry>();
        }

        return latest.Values
            .OrderByDescending(e => e.UpdatedAt, StringComparer.Ordinal)
            .Take(max)
            .ToList();
    }

    /// <summary>Mark the latest session for a project as closed cleanly (no crash prompt).</summary>
    internal static void MarkClosedClean(string projectId, string? docName, string? docPath)
    {
        if (string.IsNullOrWhiteSpace(projectId)) return;
        var recent = ReadRecent(50).FirstOrDefault(e =>
            string.Equals(e.ProjectId, projectId, StringComparison.Ordinal));
        if (recent is null) return;

        Record(new Entry
        {
            ProjectId = projectId,
            Endpoint = recent.Endpoint,
            DocName = docName ?? recent.DocName,
            DocPath = docPath ?? recent.DocPath,
            DocUid = recent.DocUid,
            TimelineHead = recent.TimelineHead,
            RecordCount = recent.RecordCount,
            LocalSnapshotCount = recent.LocalSnapshotCount,
            GeometryRecoverable = recent.GeometryRecoverable,
            AutoSealedRecordId = recent.AutoSealedRecordId,
            ClosedCleanly = true,
        });
    }

    /// <summary>
    /// Crash soft-seal covered this tip. Marks the unclean episode resolved so a later
    /// Connect in the same session does not seal again. The next capture sets unclean again.
    /// </summary>
    internal static void MarkAutoSealed(string projectId, string recordId)
    {
        if (string.IsNullOrWhiteSpace(projectId) || string.IsNullOrWhiteSpace(recordId)) return;
        var recent = ReadRecent(50).FirstOrDefault(e =>
            string.Equals(e.ProjectId, projectId, StringComparison.Ordinal));
        if (recent is null) return;

        Record(new Entry
        {
            ProjectId = projectId,
            Endpoint = recent.Endpoint,
            DocName = recent.DocName,
            DocPath = recent.DocPath,
            DocUid = recent.DocUid,
            TimelineHead = recent.TimelineHead,
            RecordCount = recent.RecordCount,
            LocalSnapshotCount = recent.LocalSnapshotCount,
            GeometryRecoverable = recent.GeometryRecoverable,
            ClosedCleanly = true,
            AutoSealedRecordId = recordId,
        });
    }
}

