using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ooo.Client;

/// <summary>
/// Local capture journal when OOO Core is unreachable.
/// Path: %LOCALAPPDATA%/Ooo/capture-journal/{vaultId}.jsonl
/// </summary>
public static class CaptureJournal
{
    private static readonly object Gate = new();

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    public sealed class Item
    {
        [JsonPropertyName("vault_id")]
        public string VaultId { get; set; } = "";

        [JsonPropertyName("record_id")]
        public string RecordId { get; set; } = "";

        [JsonPropertyName("timeline_id")]
        public string TimelineId { get; set; } = "tl_main";

        [JsonPropertyName("predecessor")]
        public string? Predecessor { get; set; }

        [JsonPropertyName("payload_json")]
        public string PayloadJson { get; set; } = "";

        [JsonPropertyName("label")]
        public string? Label { get; set; }

        [JsonPropertyName("enqueued_utc")]
        public string EnqueuedUtc { get; set; } = "";

        [JsonPropertyName("attempts")]
        public int Attempts { get; set; }

        [JsonPropertyName("next_retry_utc")]
        public string? NextRetryUtc { get; set; }

        [JsonPropertyName("last_error")]
        public string? LastError { get; set; }
    }

    public static string RootDir
    {
        get
        {
            var baseDir = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            if (string.IsNullOrWhiteSpace(baseDir))
                baseDir = Path.GetTempPath();
            var dir = Path.Combine(baseDir, "Ooo", "capture-journal");
            Directory.CreateDirectory(dir);
            return dir;
        }
    }

    public static string PathForVault(string vaultId)
    {
        var safe = SanitizeFileName(vaultId);
        return Path.Combine(RootDir, safe + ".jsonl");
    }

    public static void Enqueue(
        string vaultId,
        string recordId,
        string timelineId,
        string? predecessor,
        JsonElement payload,
        string? label = null,
        string? lastError = null)
    {
        if (string.IsNullOrWhiteSpace(vaultId) || string.IsNullOrWhiteSpace(recordId))
            return;

        var item = new Item
        {
            VaultId = vaultId,
            RecordId = recordId,
            TimelineId = string.IsNullOrWhiteSpace(timelineId) ? "tl_main" : timelineId,
            Predecessor = predecessor,
            PayloadJson = payload.GetRawText(),
            Label = label,
            EnqueuedUtc = DateTime.UtcNow.ToString("o"),
            Attempts = 0,
            NextRetryUtc = DateTime.UtcNow.ToString("o"),
            LastError = lastError,
        };

        lock (Gate)
        {
            var path = PathForVault(vaultId);
            var existing = ReadAllUnlocked(path);
            existing.RemoveAll(x => string.Equals(x.RecordId, recordId, StringComparison.Ordinal));
            existing.Add(item);
            RewriteUnlocked(path, existing);
        }
    }

    public static int PendingCount(string? vaultId = null)
    {
        lock (Gate)
        {
            if (!string.IsNullOrWhiteSpace(vaultId))
                return ReadAllUnlocked(PathForVault(vaultId!)).Count;
            var total = 0;
            foreach (var file in Directory.EnumerateFiles(RootDir, "*.jsonl"))
                total += ReadAllUnlocked(file).Count;
            return total;
        }
    }

    public static bool Contains(string vaultId, string recordId)
    {
        if (string.IsNullOrWhiteSpace(vaultId) || string.IsNullOrWhiteSpace(recordId))
            return false;
        lock (Gate)
        {
            return ReadAllUnlocked(PathForVault(vaultId))
                .Any(x => string.Equals(x.RecordId, recordId, StringComparison.Ordinal));
        }
    }

    /// <summary>Rewrite predecessor / payload id after a local record was remapped on flush.</summary>
    public static void RemapPendingReferences(string vaultId, string oldRecordId, string newRecordId)
    {
        if (string.IsNullOrWhiteSpace(vaultId)
            || string.IsNullOrWhiteSpace(oldRecordId)
            || string.IsNullOrWhiteSpace(newRecordId)
            || string.Equals(oldRecordId, newRecordId, StringComparison.Ordinal))
            return;

        lock (Gate)
        {
            var path = PathForVault(vaultId);
            var existing = ReadAllUnlocked(path);
            var changed = false;
            foreach (var item in existing)
            {
                if (string.Equals(item.Predecessor, oldRecordId, StringComparison.Ordinal))
                {
                    item.Predecessor = newRecordId;
                    changed = true;
                }
                if (!string.IsNullOrEmpty(item.PayloadJson)
                    && item.PayloadJson.IndexOf(oldRecordId, StringComparison.Ordinal) >= 0)
                {
                    item.PayloadJson = item.PayloadJson.Replace(oldRecordId, newRecordId);
                    changed = true;
                }
            }
            if (changed) RewriteUnlocked(path, existing);
        }
    }

    public static string StatusLine(string? vaultId = null)
    {
        var n = PendingCount(vaultId);
        if (n <= 0) return "";
        return n == 1
            ? "Queued locally (1)"
            : $"Queued locally ({n})";
    }

    public static IReadOnlyList<Item> PeekOrdered(string vaultId, int max = 100)
    {
        lock (Gate)
        {
            return ReadAllUnlocked(PathForVault(vaultId))
                .OrderBy(x => x.EnqueuedUtc, StringComparer.Ordinal)
                .Take(max)
                .ToList();
        }
    }

    public static IReadOnlyList<string> VaultIdsWithPending()
    {
        lock (Gate)
        {
            var ids = new List<string>();
            foreach (var file in Directory.EnumerateFiles(RootDir, "*.jsonl"))
            {
                var name = Path.GetFileNameWithoutExtension(file);
                if (!string.IsNullOrWhiteSpace(name) && ReadAllUnlocked(file).Count > 0)
                    ids.Add(name);
            }
            return ids;
        }
    }

    public static void MarkAttempt(string vaultId, string recordId, string? error, TimeSpan backoff)
    {
        lock (Gate)
        {
            var path = PathForVault(vaultId);
            var existing = ReadAllUnlocked(path);
            var changed = false;
            foreach (var item in existing)
            {
                if (!string.Equals(item.RecordId, recordId, StringComparison.Ordinal)) continue;
                item.Attempts += 1;
                item.LastError = error;
                item.NextRetryUtc = DateTime.UtcNow.Add(backoff).ToString("o");
                changed = true;
            }
            if (changed) RewriteUnlocked(path, existing);
        }
    }

    public static void Remove(string vaultId, string recordId)
    {
        lock (Gate)
        {
            var path = PathForVault(vaultId);
            var existing = ReadAllUnlocked(path);
            var before = existing.Count;
            existing.RemoveAll(x => string.Equals(x.RecordId, recordId, StringComparison.Ordinal));
            if (existing.Count != before)
                RewriteUnlocked(path, existing);
        }
    }

    public static bool SelfTestRoundTrip(string vaultId = "vault_journal_selftest")
    {
        var recordId = "rec_local_selftest_" + Guid.NewGuid().ToString("N").Substring(0, 8);
        try
        {
            using var doc = JsonDocument.Parse(
                $"{{\"id\":\"{recordId}\",\"project_id\":\"{vaultId}\",\"timeline_id\":\"tl_main\"}}");
            Enqueue(vaultId, recordId, "tl_main", null, doc.RootElement.Clone(), "journal selftest");
            if (PendingCount(vaultId) < 1) return false;
            var ordered = PeekOrdered(vaultId);
            if (!ordered.Any(x => string.Equals(x.RecordId, recordId, StringComparison.Ordinal)))
                return false;
            Remove(vaultId, recordId);
            return !PeekOrdered(vaultId).Any(x =>
                string.Equals(x.RecordId, recordId, StringComparison.Ordinal));
        }
        finally
        {
            try
            {
                var path = PathForVault(vaultId);
                if (File.Exists(path)) File.Delete(path);
            }
            catch
            {
                // ignore
            }
        }
    }

    private static List<Item> ReadAllUnlocked(string path)
    {
        var list = new List<Item>();
        if (!File.Exists(path)) return list;
        foreach (var line in File.ReadAllLines(path))
        {
            if (string.IsNullOrWhiteSpace(line)) continue;
            try
            {
                var item = JsonSerializer.Deserialize<Item>(line, JsonOptions);
                if (item is not null && !string.IsNullOrWhiteSpace(item.RecordId))
                    list.Add(item);
            }
            catch
            {
                // skip
            }
        }
        return list;
    }

    private static void RewriteUnlocked(string path, List<Item> items)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path) ?? RootDir);
        if (items.Count == 0)
        {
            if (File.Exists(path)) File.Delete(path);
            return;
        }
        var lines = items.Select(i => JsonSerializer.Serialize(i, JsonOptions));
        File.WriteAllText(path, string.Join(Environment.NewLine, lines) + Environment.NewLine);
    }

    private static string SanitizeFileName(string vaultId)
    {
        var invalid = Path.GetInvalidFileNameChars();
        var chars = vaultId.Trim().Select(c => invalid.Contains(c) ? '_' : c).ToArray();
        var s = new string(chars);
        return string.IsNullOrWhiteSpace(s) ? "unknown" : s;
    }
}
