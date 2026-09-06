using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ooo.Client;

/// <summary>
/// Durable tip CAD upload queue (Dropbox/LFS pattern: keep path until ACK).
/// Path: %LOCALAPPDATA%/Ooo/tip-cad-outbox/{vaultId}.jsonl
/// </summary>
public static class EsiTipCadOutbox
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
        public string? EsiProjectId { get; set; }

        [JsonPropertyName("record_id")]
        public string? RecordId { get; set; }

        [JsonPropertyName("label")]
        public string? Label { get; set; }

        [JsonPropertyName("sheet_path")]
        public string SheetPath { get; set; } = "";

        [JsonPropertyName("filename")]
        public string Filename { get; set; } = "tip.3dm";

        [JsonPropertyName("delete_after")]
        public bool DeleteAfter { get; set; }

        [JsonPropertyName("fingerprint")]
        public string? Fingerprint { get; set; }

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
            var dir = Path.Combine(baseDir, "Ooo", "tip-cad-outbox");
            Directory.CreateDirectory(dir);
            return dir;
        }
    }

    public static string PathForVault(string vaultId)
    {
        var safe = Sanitize(vaultId);
        return Path.Combine(RootDir, safe + ".jsonl");
    }

    public static void Enqueue(Item item)
    {
        if (item is null || string.IsNullOrWhiteSpace(item.VaultId) || string.IsNullOrWhiteSpace(item.SheetPath))
            return;

        item.EnqueuedUtc = string.IsNullOrWhiteSpace(item.EnqueuedUtc)
            ? DateTime.UtcNow.ToString("o")
            : item.EnqueuedUtc;
        item.NextRetryUtc ??= DateTime.UtcNow.ToString("o");

        lock (Gate)
        {
            var path = PathForVault(item.VaultId);
            var existing = ReadAllUnlocked(path);
            existing.RemoveAll(x =>
                string.Equals(x.RecordId, item.RecordId, StringComparison.Ordinal)
                && !string.IsNullOrWhiteSpace(item.RecordId)
                || string.Equals(x.SheetPath, item.SheetPath, StringComparison.OrdinalIgnoreCase));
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

    public static List<Item> PeekDue(string vaultId, int limit = 8)
    {
        lock (Gate)
        {
            var now = DateTime.UtcNow;
            return ReadAllUnlocked(PathForVault(vaultId))
                .Where(x =>
                {
                    if (string.IsNullOrWhiteSpace(x.NextRetryUtc)) return true;
                    return DateTime.TryParse(x.NextRetryUtc, out var due) && due <= now;
                })
                .OrderBy(x => x.EnqueuedUtc)
                .Take(Math.Max(1, limit))
                .ToList();
        }
    }

    public static void MarkSuccess(string vaultId, string sheetPath, string? recordId)
    {
        lock (Gate)
        {
            var path = PathForVault(vaultId);
            var existing = ReadAllUnlocked(path);
            existing.RemoveAll(x =>
                string.Equals(x.SheetPath, sheetPath, StringComparison.OrdinalIgnoreCase)
                || (!string.IsNullOrWhiteSpace(recordId)
                    && string.Equals(x.RecordId, recordId, StringComparison.Ordinal)));
            RewriteUnlocked(path, existing);
        }
    }

    public static void MarkFailure(string vaultId, string sheetPath, string? recordId, string? error)
    {
        lock (Gate)
        {
            var path = PathForVault(vaultId);
            var existing = ReadAllUnlocked(path);
            var hit = existing.FirstOrDefault(x =>
                string.Equals(x.SheetPath, sheetPath, StringComparison.OrdinalIgnoreCase)
                || (!string.IsNullOrWhiteSpace(recordId)
                    && string.Equals(x.RecordId, recordId, StringComparison.Ordinal)));
            if (hit is null) return;
            hit.Attempts = Math.Max(0, hit.Attempts) + 1;
            hit.LastError = error;
            var delaySec = Math.Min(300, (int)Math.Pow(2, Math.Min(hit.Attempts, 6)));
            hit.NextRetryUtc = DateTime.UtcNow.AddSeconds(delaySec).ToString("o");
            RewriteUnlocked(path, existing);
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
                if (item is not null) list.Add(item);
            }
            catch
            {
                /* skip bad line */
            }
        }
        return list;
    }

    private static void RewriteUnlocked(string path, List<Item> items)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var tmp = path + ".tmp";
        using (var sw = new StreamWriter(tmp, false))
        {
            foreach (var item in items)
                sw.WriteLine(JsonSerializer.Serialize(item, JsonOptions));
        }
        if (File.Exists(path)) File.Delete(path);
        File.Move(tmp, path);
    }

    private static string Sanitize(string vaultId)
    {
        var s = (vaultId ?? "").Trim();
        foreach (var c in Path.GetInvalidFileNameChars())
            s = s.Replace(c, '_');
        return string.IsNullOrWhiteSpace(s) ? "vault" : s;
    }
}
