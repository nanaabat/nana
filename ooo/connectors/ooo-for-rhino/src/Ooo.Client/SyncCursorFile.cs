using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ooo.Client;

/// <summary>Per-vault sync cursor beside local OOO data (ADR-005).</summary>
public static class SyncCursorFile
{
    private static readonly object Gate = new();

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    public static string RootDir
    {
        get
        {
            var baseDir = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            if (string.IsNullOrWhiteSpace(baseDir))
                baseDir = Path.GetTempPath();
            var dir = Path.Combine(baseDir, "Ooo", "sync-cursors");
            Directory.CreateDirectory(dir);
            return dir;
        }
    }

    public static string PeerId
    {
        get
        {
            var path = Path.Combine(RootDir, "peer_id.txt");
            lock (Gate)
            {
                if (File.Exists(path))
                {
                    var existing = File.ReadAllText(path).Trim();
                    if (!string.IsNullOrWhiteSpace(existing)) return existing;
                }
                var id = "peer_" + Guid.NewGuid().ToString("N");
                File.WriteAllText(path, id);
                return id;
            }
        }
    }

    public static string? Get(string vaultId, string timelineId)
    {
        lock (Gate)
        {
            var map = Load(vaultId);
            map.TryGetValue(Key(timelineId), out var cursor);
            return cursor;
        }
    }

    public static void Set(string vaultId, string timelineId, string? cursor)
    {
        if (string.IsNullOrWhiteSpace(cursor)) return;
        lock (Gate)
        {
            var map = Load(vaultId);
            map[Key(timelineId)] = cursor!;
            Save(vaultId, map);
        }
    }

    private static string Key(string timelineId) =>
        string.IsNullOrWhiteSpace(timelineId) ? "tl_main" : timelineId;

    private static string PathFor(string vaultId)
    {
        var invalid = Path.GetInvalidFileNameChars();
        var chars = vaultId.Trim().ToCharArray();
        for (var i = 0; i < chars.Length; i++)
            if (Array.IndexOf(invalid, chars[i]) >= 0) chars[i] = '_';
        return Path.Combine(RootDir, new string(chars) + ".json");
    }

    private static Dictionary<string, string> Load(string vaultId)
    {
        var path = PathFor(vaultId);
        if (!File.Exists(path)) return new Dictionary<string, string>(StringComparer.Ordinal);
        try
        {
            var raw = File.ReadAllText(path);
            return JsonSerializer.Deserialize<Dictionary<string, string>>(raw, JsonOptions)
                   ?? new Dictionary<string, string>(StringComparer.Ordinal);
        }
        catch
        {
            return new Dictionary<string, string>(StringComparer.Ordinal);
        }
    }

    private static void Save(string vaultId, Dictionary<string, string> map)
    {
        File.WriteAllText(PathFor(vaultId), JsonSerializer.Serialize(map, JsonOptions));
    }
}
