using System;
using System.IO;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ooo.Client;

/// <summary>
/// Folder-linked vault home: <c>{folder}/.tv/vault.json</c> (canonical).
/// Reads legacy <c>.ooo/vault.json</c> for older checkouts. Sheets under the folder
/// inherit this vault on open/save (ADR-012 folder pair). Folder is not the Vault.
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

    /// <summary>Schema marker: TEROS vault home (TV = git + GOS).</summary>
    [JsonPropertyName("product")]
    public string? Product { get; set; } = "teros_tv";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    /// <summary>Canonical write path: <c>.tv/vault.json</c>.</summary>
    public static string? ConfigPathForFolder(string? folderPath)
        => LocalVaultLayout.TvVaultJsonPath(folderPath);

    public static string? ConfigPathNearDocument(string? documentPath)
    {
        if (string.IsNullOrWhiteSpace(documentPath)) return null;
        var dir = Path.GetDirectoryName(documentPath);
        return ConfigPathForFolder(dir);
    }

    public static bool TryLoadNearDocument(string? documentPath, out VaultHome home)
    {
        home = new VaultHome();
        if (string.IsNullOrWhiteSpace(documentPath)) return false;
        var dir = Path.GetDirectoryName(documentPath);
        return TryLoadFolder(dir, out home);
    }

    public static bool TryLoadFolder(string? folderPath, out VaultHome home)
    {
        home = new VaultHome();
        var path = LocalVaultLayout.ResolveExistingVaultJson(folderPath);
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

    /// <summary>Always writes canonical <c>.tv/vault.json</c> (does not write under <c>.ooo</c>).</summary>
    public void SaveToFolder(string folderPath)
    {
        var path = ConfigPathForFolder(folderPath)
            ?? throw new InvalidOperationException("Invalid vault home folder.");
        var dir = Path.GetDirectoryName(path)!;
        Directory.CreateDirectory(dir);
        if (string.IsNullOrWhiteSpace(Product))
            Product = "teros_tv";
        File.WriteAllText(path, JsonSerializer.Serialize(this, JsonOptions));
    }

    /// <summary>Outcome of <see cref="EnsureForFolder"/> (Connect or Save).</summary>
    public enum EnsureResult
    {
        SkippedInvalidPath,
        SkippedConflict,
        Created,
        UpdatedLabel,
        Unchanged,
    }

    /// <summary>
    /// One vault_id per folder. Creates <c>.tv/vault.json</c> on first bind; updates label when
    /// the session display title changes. Skips when another vault already owns the folder.
    /// Migrates onto <c>.tv</c> even when the existing home was only under <c>.ooo</c>.
    /// </summary>
    public static EnsureResult EnsureForFolder(
        string? folderPath,
        string vaultId,
        string oooEndpoint,
        string? esiProjectUrl = null,
        string? label = null)
    {
        if (string.IsNullOrWhiteSpace(folderPath) || string.IsNullOrWhiteSpace(vaultId))
            return EnsureResult.SkippedInvalidPath;

        var folder = folderPath!;

        if (TryLoadFolder(folder, out var existing))
        {
            if (!string.Equals(existing.VaultId, vaultId, StringComparison.Ordinal))
                return EnsureResult.SkippedConflict;

            var trimmedLabel = string.IsNullOrWhiteSpace(label) ? null : label.Trim();
            var needsTvWrite = LocalVaultLayout.TvVaultJsonPath(folder) is { } tvPath
                && !File.Exists(tvPath);
            var labelChanged = !string.IsNullOrWhiteSpace(trimmedLabel)
                && !string.Equals(existing.Label, trimmedLabel, StringComparison.Ordinal);

            if (labelChanged || needsTvWrite)
            {
                if (labelChanged)
                    existing.Label = trimmedLabel;
                if (string.IsNullOrWhiteSpace(existing.OooEndpoint))
                    existing.OooEndpoint = oooEndpoint.TrimEnd('/');
                if (string.IsNullOrWhiteSpace(existing.EsiProjectUrl) && !string.IsNullOrWhiteSpace(esiProjectUrl))
                    existing.EsiProjectUrl = esiProjectUrl;
                existing.Product = "teros_tv";
                existing.SaveToFolder(folder);
                return labelChanged ? EnsureResult.UpdatedLabel : EnsureResult.Created;
            }

            return EnsureResult.Unchanged;
        }

        var home = new VaultHome
        {
            VaultId = vaultId,
            OooEndpoint = oooEndpoint.TrimEnd('/'),
            EsiProjectUrl = esiProjectUrl,
            Label = string.IsNullOrWhiteSpace(label) ? null : label.Trim(),
            Product = "teros_tv",
        };
        home.SaveToFolder(folder);
        return EnsureResult.Created;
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
