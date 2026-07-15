using System;
using System.IO;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ooo.Client;

/// <summary>Vault anchor beside the host document — ADR-012 (.ooo/&lt;file&gt;.json).</summary>
public sealed class VaultAnchor
{
    public const string DefaultProtocol = "1.0.0-mvp";
    public const string DefaultEngineProfileId = "OOO-ECHO-r1";

    [JsonPropertyName("vault_id")]
    public string VaultId { get; set; } = "";

    [JsonPropertyName("ooo_endpoint")]
    public string OooEndpoint { get; set; } = "";

    [JsonPropertyName("protocol")]
    public string Protocol { get; set; } = DefaultProtocol;

    [JsonPropertyName("engine_profile_id")]
    public string EngineProfileId { get; set; } = DefaultEngineProfileId;

    [JsonPropertyName("esi_project_url")]
    public string? EsiProjectUrl { get; set; }

    [JsonPropertyName("host_path")]
    public string? HostPath { get; set; }

    /// <summary>Timeline record id matching the last saved .3dm geometry (for land genesis).</summary>
    [JsonPropertyName("last_synced_record_id")]
    public string? LastSyncedRecordId { get; set; }

    /// <summary>Active timeline on this sheet (Knife child sheets use a child timeline).</summary>
    [JsonPropertyName("timeline_id")]
    public string? TimelineId { get; set; }

    /// <summary>Parent sheet path when this file was knifed from another (soft link until Zip).</summary>
    [JsonPropertyName("knife_from_host_path")]
    public string? KnifeFromHostPath { get; set; }

    [JsonPropertyName("knife_from_record_id")]
    public string? KnifeFromRecordId { get; set; }

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    /// <summary>Per-file anchor: <c>{docDir}/.ooo/{fileName}.json</c>.</summary>
    public static string? ConfigPathForDocument(string? documentPath)
    {
        if (string.IsNullOrWhiteSpace(documentPath)) return null;
        var dir = Path.GetDirectoryName(documentPath);
        var fileName = Path.GetFileName(documentPath);
        if (string.IsNullOrEmpty(dir) || string.IsNullOrEmpty(fileName)) return null;
        return Path.Combine(dir, ".ooo", fileName + ".json");
    }

    /// <summary>Legacy shared anchor (one per folder) — only used when <see cref="HostPath"/> matches.</summary>
    public static string? LegacyConfigPathForDocument(string? documentPath)
    {
        if (string.IsNullOrWhiteSpace(documentPath)) return null;
        var dir = Path.GetDirectoryName(documentPath);
        if (string.IsNullOrEmpty(dir)) return null;
        return Path.Combine(dir, ".ooo", "config.json");
    }

    public static bool HostPathsEqual(string? anchorHostPath, string? documentPath)
    {
        if (string.IsNullOrWhiteSpace(anchorHostPath) || string.IsNullOrWhiteSpace(documentPath))
            return false;

        try
        {
            var a = Path.GetFullPath(anchorHostPath).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
            var b = Path.GetFullPath(documentPath).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
            return string.Equals(a, b, StringComparison.OrdinalIgnoreCase);
        }
        catch
        {
            return string.Equals(anchorHostPath, documentPath, StringComparison.OrdinalIgnoreCase);
        }
    }

    public static bool TryLoad(string documentPath, out VaultAnchor anchor)
    {
        anchor = new VaultAnchor();
        if (string.IsNullOrWhiteSpace(documentPath)) return false;

        var perFilePath = ConfigPathForDocument(documentPath);
        if (perFilePath is not null && File.Exists(perFilePath))
            return TryLoadFromPath(documentPath, perFilePath, out anchor);

        var legacyPath = LegacyConfigPathForDocument(documentPath);
        if (legacyPath is not null && File.Exists(legacyPath))
            return TryLoadFromPath(documentPath, legacyPath, out anchor);

        return false;
    }

    private static bool TryLoadFromPath(string documentPath, string path, out VaultAnchor anchor)
    {
        anchor = new VaultAnchor();
        try
        {
            var json = File.ReadAllText(path);
            var parsed = JsonSerializer.Deserialize<VaultAnchor>(json, JsonOptions);
            if (parsed is null || string.IsNullOrWhiteSpace(parsed.VaultId)) return false;
            if (!HostPathsEqual(parsed.HostPath, documentPath)) return false;
            anchor = parsed;
            return true;
        }
        catch
        {
            return false;
        }
    }

    public void Save(string documentPath)
    {
        var path = ConfigPathForDocument(documentPath)
            ?? throw new InvalidOperationException("Document must be saved before writing vault anchor.");
        HostPath = documentPath;
        var dir = Path.GetDirectoryName(path)!;
        Directory.CreateDirectory(dir);
        var json = JsonSerializer.Serialize(this, JsonOptions);
        File.WriteAllText(path, json);
    }
}
