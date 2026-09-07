using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace Ooo.Client;

/// <summary>Durable PNG delivery, independent of Seal and history/CAD queues.</summary>
public sealed class EsiViewportOutbox
{
    public static EsiViewportOutbox Default { get; } = new EsiViewportOutbox(
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Ooo", "esi-viewport-outbox"));

    private readonly string _root;
    private readonly string _mutexName;

    public EsiViewportOutbox(string root)
    {
        _root = Path.GetFullPath(root);
        _mutexName = "OooViewportOutbox-" + Hash(_root.ToUpperInvariant());
    }

    public sealed class Item
    {
        public string AppUrl { get; set; } = "";
        public string VaultId { get; set; } = "";
        public string ProjectId { get; set; } = "";
        public string RecordId { get; set; } = "";
        public string Role { get; set; } = "witness";
        public string? Label { get; set; }
        public byte[] Png { get; set; } = Array.Empty<byte>();
        public string Revision { get; set; } = "";
        public int Attempts { get; set; }
        public DateTime NextRetryUtc { get; set; }
        public string? LastError { get; set; }
    }

    public void Enqueue(string appUrl, string vaultId, string projectId, string recordId,
        byte[] png, string? label = null, string? role = null)
    {
        if (string.IsNullOrWhiteSpace(appUrl) || string.IsNullOrWhiteSpace(vaultId)
            || string.IsNullOrWhiteSpace(recordId) || png == null || png.Length == 0)
            throw new ArgumentException("A host, vault, record and PNG are required.");
        var item = new Item
        {
            AppUrl = NormalizeHost(appUrl), VaultId = vaultId.Trim(), ProjectId = projectId,
            RecordId = recordId.Trim(), Png = png, Label = label,
            Role = role == "studio" ? "studio" : "witness",
            Revision = Guid.NewGuid().ToString("N"), NextRetryUtc = DateTime.UtcNow,
        };
        WithLock(() => Save(item));
    }

    public IReadOnlyList<Item> PeekReady(string appUrl, DateTime nowUtc, int max = 20)
    {
        var items = new List<Item>();
        if (max <= 0) return items;
        WithLock(() =>
        {
            if (!Directory.Exists(_root)) return;
            foreach (var path in Directory.EnumerateFiles(_root, "*.json"))
            {
                var item = Read(path);
                if (item != null && item.Png.Length > 0 && item.NextRetryUtc <= nowUtc
                    && item.AppUrl == NormalizeHost(appUrl))
                {
                    items.Add(item);
                    // Bound retained image bytes even after a long outage.
                    if (items.Count > max)
                        items.Remove(items.OrderByDescending(i => i.NextRetryUtc).First());
                }
            }
        });
        return items.OrderBy(i => i.NextRetryUtc).Take(max).ToList();
    }

    /// <summary>Only acknowledge the version sent; a newer capture must survive an old response.</summary>
    public void Complete(Item sent) => WithLock(() =>
    {
        var path = PathFor(sent);
        if (Read(path)?.Revision == sent.Revision) File.Delete(path);
    });

    public void Failed(Item sent, string error, DateTime nowUtc) => WithLock(() =>
    {
        var current = Read(PathFor(sent));
        if (current?.Revision != sent.Revision) return;
        current.Attempts++;
        current.LastError = error.Length > 1000 ? error.Substring(0, 1000) : error;
        current.NextRetryUtc = nowUtc.AddSeconds(Math.Min(300, Math.Pow(2, Math.Min(current.Attempts, 8))));
        Save(current);
    });

    /// <summary>Upload original bytes after restart, resolving record remaps at delivery time.</summary>
    public async Task FlushAsync(string appUrl, Func<Item, string, Task> upload,
        Func<string, string, string> resolveRecord, Action<Item, string?>? report = null)
    {
        foreach (var item in PeekReady(appUrl, DateTime.UtcNow))
        {
            string? error = null;
            try
            {
                var recordId = resolveRecord(item.VaultId, item.RecordId);
                await upload(item, recordId).ConfigureAwait(false);
                Complete(item);
            }
            catch (Exception ex)
            {
                error = ex.Message;
                Failed(item, error, DateTime.UtcNow);
            }
            report?.Invoke(item, error);
        }
    }

    private void Save(Item item)
    {
        Directory.CreateDirectory(_root);
        var path = PathFor(item);
        var temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            var bytes = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(item));
            using (var stream = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                stream.Write(bytes, 0, bytes.Length);
                stream.Flush(true);
            }
            if (File.Exists(path)) File.Replace(temp, path, null);
            else File.Move(temp, path);
        }
        finally { if (File.Exists(temp)) File.Delete(temp); }
    }

    private static Item? Read(string path)
    {
        if (!File.Exists(path)) return null;
        try { return JsonSerializer.Deserialize<Item>(File.ReadAllText(path)); }
        catch (JsonException) { return null; } // Keep damaged entries for diagnosis.
    }

    private string PathFor(Item item) => Path.Combine(_root,
        Hash(JsonSerializer.Serialize(new[] { item.AppUrl, item.VaultId, item.ProjectId, item.RecordId, item.Role })) + ".json");

    private static string NormalizeHost(string host) => host.Trim().TrimEnd('/').ToLowerInvariant();

    private static string Hash(string value)
    {
        using var sha = SHA256.Create();
        return BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(value))).Replace("-", "");
    }

    private void WithLock(Action action)
    {
        using var mutex = new Mutex(false, _mutexName);
        try { mutex.WaitOne(); }
        catch (AbandonedMutexException) { /* Previous process exited; atomic files remain usable. */ }
        try { action(); }
        finally { mutex.ReleaseMutex(); }
    }
}
