using System;
using System.IO;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ooo.Client;

/// <summary>
/// Folder-linked vault home: <c>{folder}/.ooo/vault.json</c>.
/// Sheets under the folder inherit this vault on open/save (ADR-012 folder pair).
/// </summary>
public sealed class VaultHome
{
    [JsonPropertyName("vault_id")]
    public string VaultId { get; set; } = "";

    [JsonPropertyName("ooo_endpoint")]
    public string OooEndpoint { get; set; } = "";

    [JsonPropertyName("esi_project_url")]
    public string? EsiProjectUrl { get; set; }

    /// <summary>Display title only (rename vault). Not the sheet / CAD filename.</summary>
    [JsonPropertyName("label")]
    public string? Label { get; set; }

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    public static string? ConfigPathForFolder(string? folderPath)
    {
        if (string.IsNullOrWhiteSpace(folderPath)) return null;
        try
        {
            var full = Path.GetFullPath(folderPath);
            return Path.Combine(full, ".ooo", "vault.json");
        }
        catch
        {
            return null;
        }
    }

    public static string? ConfigPathNearDocument(string? documentPath)
    {
        if (string.IsNullOrWhiteSpace(documentPath)) return null;
        var dir = Path.GetDirectoryName(documentPath);
        return ConfigPathForFolder(dir);
    }

    public static bool TryLoadNearDocument(string? documentPath, out VaultHome home)
    {
        home = new VaultHome();
        var path = ConfigPathNearDocument(documentPath);
        return path is not null && TryLoadFromPath(path, out home);
    }

    public static bool TryLoadFolder(string? folderPath, out VaultHome home)
    {
        home = new VaultHome();
        var path = ConfigPathForFolder(folderPath);
        return path is not null && TryLoadFromPath(path, out home);
    }

    private static bool TryLoadFromPath(string path, out VaultHome home)
    {
        home = new VaultHome();
        try
        {
            if (!File.Exists(path)) return false;
            var parsed = JsonSerializer.Deserialize<VaultHome>(File.ReadAllText(path), JsonOptions);
            if (parsed is null || string.IsNullOrWhiteSpace(parsed.VaultId)) return false;
            home = parsed;
            return true;
        }
        catch
        {
            return false;
        }
    }

    public void SaveToFolder(string folderPath)
    {
        var path = ConfigPathForFolder(folderPath)
            ?? throw new InvalidOperationException("Invalid vault home folder.");
        var dir = Path.GetDirectoryName(path)!;
        Directory.CreateDirectory(dir);
        File.WriteAllText(path, JsonSerializer.Serialize(this, JsonOptions));
    }

    /// <summary>True when <paramref name="documentPath"/> is inside <paramref name="folderPath"/>.</summary>
    public static bool DocumentIsUnderFolder(string? documentPath, string? folderPath)
    {
        if (string.IsNullOrWhiteSpace(documentPath) || string.IsNullOrWhiteSpace(folderPath))
            return false;
        try
        {
            var docFull = Path.GetFullPath(documentPath);
            var folderFull = Path.GetFullPath(folderPath)
                .TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
            var docDir = Path.GetDirectoryName(docFull) ?? "";
            var prefix = folderFull + Path.DirectorySeparatorChar;
            return string.Equals(docDir, folderFull, StringComparison.OrdinalIgnoreCase)
                || docDir.StartsWith(prefix, StringComparison.OrdinalIgnoreCase);
        }
        catch
        {
            return false;
        }
    }
}
