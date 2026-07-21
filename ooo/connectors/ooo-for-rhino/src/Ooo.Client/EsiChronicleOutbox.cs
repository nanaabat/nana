using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ooo.Client;

/// <summary>
/// Disk outbox for Esi chronicle mirrors. Failed syncs enqueue here and flush when online.
/// Path: %LOCALAPPDATA%/Ooo/esi-outbox/{vaultId}.jsonl
/// </summary>
public static class EsiChronicleOutbox
{
    private static readonly object Gate = new();

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
    };

    public sealed class Item
    {
        [JsonPropertyName("vault_id")]
        public string VaultId { get; set; } = "";

        [JsonPropertyName("esi_project_id")]
        public string EsiProjectId { get; set; } = "";

        [JsonPropertyName("project_title")]
        public string? ProjectTitle { get; set; }

        [JsonPropertyName("branch_label")]
        public string? BranchLabel { get; set; }

        [JsonPropertyName("entry")]
        public HistoryEntry Entry { get; set; } = new();

        [JsonPropertyName("attempts")]
        public int Attempts { get; set; }

        [JsonPropertyName("next_retry_utc")]
        public string? NextRetryUtc { get; set; }

        [JsonPropertyName("enqueued_utc")]
        public string EnqueuedUtc { get; set; } = "";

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
            var dir = Path.Combine(baseDir, "Ooo", "esi-outbox");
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
        string esiProjectId,
        string? projectTitle,
        string? branchLabel,
        HistoryEntry entry,
        string? lastError = null)
    {
        if (string.IsNullOrWhiteSpace(vaultId) || string.IsNullOrWhiteSpace(entry?.RecordId))
            return;

        var item = new Item
        {
            VaultId = vaultId,
            EsiProjectId = esiProjectId ?? "",
            ProjectTitle = projectTitle,
            BranchLabel = branchLabel,
            Entry = entry,
            Attempts = 0,
            NextRetryUtc = DateTime.UtcNow.ToString("o"),
            EnqueuedUtc = DateTime.UtcNow.ToString("o"),
            LastError = lastError,
        };

        lock (Gate)
        {
            var path = PathForVault(vaultId);
            var existing = ReadAllUnlocked(path);
            // Idempotent: replace same record id rather than duplicate.
            existing.RemoveAll(x =>
                string.Equals(x.Entry?.RecordId, entry.RecordId, StringComparison.Ordinal));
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

    public static string StatusLine(string? vaultId = null)
    {
        var n = PendingCount(vaultId);
        if (n <= 0) return "";
        return n == 1
            ? "Offline. 1 change waiting"
            : $"Offline. {n} changes waiting";
    }

    /// <summary>All items for a vault (or all vaults), including not-yet-ready retries.</summary>
    public static IReadOnlyList<Item> PeekAll(string? vaultId = null, int max = 200)
    {
        lock (Gate)
        {
            var items = new List<Item>();
            IEnumerable<string> files = string.IsNullOrWhiteSpace(vaultId)
                ? Directory.EnumerateFiles(RootDir, "*.jsonl")
                : new[] { PathForVault(vaultId!) };

            foreach (var file in files)
            {
                foreach (var item in ReadAllUnlocked(file))
                {
                    items.Add(item);
                    if (items.Count >= max) return items;
                }
            }
            return items;
        }
    }

    public static IReadOnlyList<Item> PeekReady(string? vaultId = null, int max = 50)
    {
        var now = DateTime.UtcNow;
        lock (Gate)
        {
            var items = new List<Item>();
            IEnumerable<string> files = string.IsNullOrWhiteSpace(vaultId)
                ? Directory.EnumerateFiles(RootDir, "*.jsonl")
                : new[] { PathForVault(vaultId!) };

            foreach (var file in files)
            {
                foreach (var item in ReadAllUnlocked(file))
                {
                    if (!IsReady(item, now)) continue;
                    items.Add(item);
                    if (items.Count >= max) return items;
                }
            }
            return items;
        }
    }

    public static void MarkAttempt(string vaultId, string recordId, string? error, TimeSpan backoff)
    {
        if (string.IsNullOrWhiteSpace(vaultId) || string.IsNullOrWhiteSpace(recordId)) return;
        lock (Gate)
        {
            var path = PathForVault(vaultId);
            var existing = ReadAllUnlocked(path);
            var changed = false;
            foreach (var item in existing)
            {
                if (!string.Equals(item.Entry?.RecordId, recordId, StringComparison.Ordinal))
                    continue;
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
        if (string.IsNullOrWhiteSpace(vaultId) || string.IsNullOrWhiteSpace(recordId)) return;
        lock (Gate)
        {
            var path = PathForVault(vaultId);
            var existing = ReadAllUnlocked(path);
            var before = existing.Count;
            existing.RemoveAll(x =>
                string.Equals(x.Entry?.RecordId, recordId, StringComparison.Ordinal));
            if (existing.Count != before)
                RewriteUnlocked(path, existing);
        }
    }

    public static void ClearVault(string vaultId)
    {
        if (string.IsNullOrWhiteSpace(vaultId)) return;
        lock (Gate)
        {
            var path = PathForVault(vaultId);
            try
            {
                if (File.Exists(path)) File.Delete(path);
            }
            catch
            {
                // ignore
            }
        }
    }

    public static void ClearAll()
    {
        lock (Gate)
        {
            foreach (var file in Directory.EnumerateFiles(RootDir, "*.jsonl"))
            {
                try { File.Delete(file); } catch { /* ignore */ }
            }
        }
    }

    /// <summary>Self-test helper: write/read/remove round-trip without network.</summary>
    public static bool SelfTestRoundTrip(string vaultId = "vault_outbox_selftest")
    {
        var recordId = "rec_outbox_selftest_" + Guid.NewGuid().ToString("N").Substring(0, 8);
        try
        {
            Enqueue(vaultId, "esi_proj_test", "selftest", "main", new HistoryEntry
            {
                RecordId = recordId,
                TimelineId = "tl_main",
                Timestamp = DateTime.UtcNow.ToString("o"),
                Label = "outbox selftest",
                Actor = "selftest",
                Tool = "rhino_action",
                HostTool = "rhino",
            });
            if (PendingCount(vaultId) < 1) return false;
            var ready = PeekReady(vaultId);
            if (!ready.Any(x => string.Equals(x.Entry.RecordId, recordId, StringComparison.Ordinal)))
                return false;
            Remove(vaultId, recordId);
            return PendingCount(vaultId) == 0
                   || !PeekReady(vaultId, 200).Any(x =>
                       string.Equals(x.Entry.RecordId, recordId, StringComparison.Ordinal));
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
                // ignore cleanup
            }
        }
    }

    private static bool IsReady(Item item, DateTime nowUtc)
    {
        if (string.IsNullOrWhiteSpace(item.NextRetryUtc)) return true;
        if (!DateTime.TryParse(item.NextRetryUtc, null,
                System.Globalization.DateTimeStyles.RoundtripKind, out var when))
            return true;
        return when <= nowUtc;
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
                if (item?.Entry is not null && !string.IsNullOrWhiteSpace(item.Entry.RecordId))
                    list.Add(item);
            }
            catch
            {
                // skip corrupt line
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
