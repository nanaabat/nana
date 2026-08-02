using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ooo.Client;

/// <summary>
/// Persists local → server id remaps after journal flush (ADR-005).
/// Land and History must resolve through this before trusting a record id.
/// </summary>
public static class IdRemapStore
{
    private static readonly object Gate = new();

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    public sealed class RemapFile
    {
        [JsonPropertyName("records")]
        public Dictionary<string, string> Records { get; set; } =
            new(StringComparer.Ordinal);

        [JsonPropertyName("nodes")]
        public Dictionary<string, string> Nodes { get; set; } =
            new(StringComparer.Ordinal);
    }

    public static string RootDir
    {
        get
        {
            var baseDir = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            if (string.IsNullOrWhiteSpace(baseDir))
                baseDir = Path.GetTempPath();
            var dir = Path.Combine(baseDir, "Ooo", "id-remap");
            Directory.CreateDirectory(dir);
            return dir;
        }
    }

    public static void RememberRecord(string vaultId, string localId, string serverId)
    {
        if (string.IsNullOrWhiteSpace(vaultId)
            || string.IsNullOrWhiteSpace(localId)
            || string.IsNullOrWhiteSpace(serverId))
            return;
        if (string.Equals(localId, serverId, StringComparison.Ordinal)) return;

        lock (Gate)
        {
            var file = Load(vaultId);
            file.Records[localId] = serverId;
            Save(vaultId, file);
        }
    }

    public static void RememberNode(string vaultId, string localNodeId, string serverNodeId)
    {
        if (string.IsNullOrWhiteSpace(vaultId)
            || string.IsNullOrWhiteSpace(localNodeId)
            || string.IsNullOrWhiteSpace(serverNodeId))
            return;
        if (string.Equals(localNodeId, serverNodeId, StringComparison.Ordinal)) return;

        lock (Gate)
        {
            var file = Load(vaultId);
            file.Nodes[localNodeId] = serverNodeId;
            Save(vaultId, file);
        }
    }

    public static string ResolveRecord(string vaultId, string recordId)
    {
        if (string.IsNullOrWhiteSpace(recordId)) return recordId;
        lock (Gate)
        {
            var file = Load(vaultId);
            var current = recordId;
            // Follow short chains (local → sync → …).
            for (var i = 0; i < 8; i++)
            {
                if (!file.Records.TryGetValue(current, out var next)
                    || string.IsNullOrWhiteSpace(next)
                    || string.Equals(next, current, StringComparison.Ordinal))
                    break;
                current = next;
            }
            return current;
        }
    }

    public static string ResolveNode(string vaultId, string nodeId)
    {
        if (string.IsNullOrWhiteSpace(nodeId)) return nodeId;
        lock (Gate)
        {
            var file = Load(vaultId);
            return file.Nodes.TryGetValue(nodeId, out var next) && !string.IsNullOrWhiteSpace(next)
                ? next
                : nodeId;
        }
    }

    public static bool HasRecordRemap(string vaultId, string recordId)
    {
        if (string.IsNullOrWhiteSpace(recordId)) return false;
        lock (Gate)
        {
            return Load(vaultId).Records.ContainsKey(recordId);
        }
    }

    /// <summary>
    /// Reverse lookup: the local record id that was remapped to <paramref name="serverId"/>, if any.
    /// Lets History/Land accept either the local or server id after a journal flush.
    /// </summary>
    public static string? FindLocalRecord(string vaultId, string serverId)
    {
        if (string.IsNullOrWhiteSpace(serverId)) return null;
        lock (Gate)
        {
            var file = Load(vaultId);
            foreach (var kvp in file.Records)
            {
                if (string.Equals(kvp.Value, serverId, StringComparison.Ordinal))
                    return kvp.Key;
            }
            return null;
        }
    }

    public static bool SelfTestRoundTrip(string vaultId = "vault_remap_selftest")
    {
        try
        {
            RememberRecord(vaultId, "rec_local_a", "rec_server_a");
            RememberNode(vaultId, "node_local_1", "node_server_1");
            var ok = ResolveRecord(vaultId, "rec_local_a") == "rec_server_a"
                     && ResolveNode(vaultId, "node_local_1") == "node_server_1";
            return ok;
        }
        finally
        {
            try
            {
                var path = PathFor(vaultId);
                if (File.Exists(path)) File.Delete(path);
            }
            catch
            {
                // ignore
            }
        }
    }

    private static string PathFor(string vaultId)
    {
        var invalid = Path.GetInvalidFileNameChars();
        var chars = vaultId.Trim().Select(c => invalid.Contains(c) ? '_' : c).ToArray();
        var s = new string(chars);
        if (string.IsNullOrWhiteSpace(s)) s = "unknown";
        return Path.Combine(RootDir, s + ".json");
    }

    private static RemapFile Load(string vaultId)
    {
        var path = PathFor(vaultId);
        if (!File.Exists(path)) return new RemapFile();
        try
        {
            var raw = File.ReadAllText(path);
            var file = JsonSerializer.Deserialize<RemapFile>(raw, JsonOptions) ?? new RemapFile();
            file.Records ??= new Dictionary<string, string>(StringComparer.Ordinal);
            file.Nodes ??= new Dictionary<string, string>(StringComparer.Ordinal);
            return file;
        }
        catch
        {
            return new RemapFile();
        }
    }

    private static void Save(string vaultId, RemapFile file)
    {
        File.WriteAllText(PathFor(vaultId), JsonSerializer.Serialize(file, JsonOptions));
    }
}
