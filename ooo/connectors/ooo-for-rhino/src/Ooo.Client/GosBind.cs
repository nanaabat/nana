using System;
using System.IO;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ooo.Client;

/// <summary>
/// GOS local bind beside a vault checkout: <c>{folder}/.gos/config.json</c>.
/// Shared with Desk and CLI so geometry history and vault id agree.
/// Does not replace <c>.tv/vault.json</c> (TEROS vault home).
/// </summary>
public sealed class GosBind
{
    [JsonPropertyName("schema_version")]
    public int SchemaVersion { get; set; } = 2;

    [JsonPropertyName("product")]
    public string Product { get; set; } = "gos_core";

    [JsonPropertyName("vault_id")]
    public string VaultId { get; set; } = "";

    [JsonPropertyName("web_origin")]
    public string? WebOrigin { get; set; }

    [JsonPropertyName("working_tree")]
    public string? WorkingTree { get; set; }

    [JsonPropertyName("ooo_endpoint")]
    public string? OooEndpoint { get; set; }

    [JsonPropertyName("note")]
    public string? Note { get; set; } =
        ".gos owns local geometry history. Desk + CLI + Rhino share this bind.";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    public enum EnsureResult
    {
        SkippedInvalidPath,
        SkippedConflict,
        Created,
        Updated,
        Unchanged,
    }

    public static bool TryLoadFolder(string? folderPath, out GosBind bind)
    {
        bind = new GosBind();
        var path = LocalVaultLayout.GosConfigPath(folderPath);
        if (path is null || !File.Exists(path)) return false;
        try
        {
            var parsed = JsonSerializer.Deserialize<GosBind>(File.ReadAllText(path), JsonOptions);
            if (parsed is null || string.IsNullOrWhiteSpace(parsed.VaultId)) return false;
            bind = parsed;
            return true;
        }
        catch
        {
            return false;
        }
    }

    public void SaveToFolder(string folderPath)
    {
        var path = LocalVaultLayout.GosConfigPath(folderPath)
            ?? throw new InvalidOperationException("Invalid GOS folder.");
        var dir = Path.GetDirectoryName(path)!;
        Directory.CreateDirectory(dir);
        File.WriteAllText(path, JsonSerializer.Serialize(this, JsonOptions) + "\n");

        // Mirror Desk: seed HEAD once so CLI status works.
        var headPath = Path.Combine(dir, "HEAD");
        if (!File.Exists(headPath))
        {
            try
            {
                File.WriteAllText(headPath, "ref: tips/main\n");
            }
            catch
            {
                // best-effort
            }
        }
    }

    /// <summary>
    /// Ensure <c>.gos/config.json</c> matches this vault. Skips when another vault owns the bind.
    /// </summary>
    public static EnsureResult EnsureForFolder(
        string? folderPath,
        string vaultId,
        string? oooEndpoint = null,
        string? webOrigin = null)
    {
        if (string.IsNullOrWhiteSpace(folderPath) || string.IsNullOrWhiteSpace(vaultId))
            return EnsureResult.SkippedInvalidPath;

        string fullFolder;
        try
        {
            fullFolder = Path.GetFullPath(folderPath);
        }
        catch
        {
            return EnsureResult.SkippedInvalidPath;
        }

        if (TryLoadFolder(fullFolder, out var existing))
        {
            if (!string.Equals(existing.VaultId, vaultId, StringComparison.Ordinal))
                return EnsureResult.SkippedConflict;

            var changed = false;
            if (string.IsNullOrWhiteSpace(existing.OooEndpoint) && !string.IsNullOrWhiteSpace(oooEndpoint))
            {
                existing.OooEndpoint = oooEndpoint.TrimEnd('/');
                changed = true;
            }
            if (string.IsNullOrWhiteSpace(existing.WebOrigin) && !string.IsNullOrWhiteSpace(webOrigin))
            {
                existing.WebOrigin = webOrigin.TrimEnd('/');
                changed = true;
            }
            if (string.IsNullOrWhiteSpace(existing.WorkingTree))
            {
                existing.WorkingTree = fullFolder;
                changed = true;
            }
            if (!changed) return EnsureResult.Unchanged;
            existing.SaveToFolder(fullFolder);
            return EnsureResult.Updated;
        }

        var bind = new GosBind
        {
            VaultId = vaultId,
            OooEndpoint = string.IsNullOrWhiteSpace(oooEndpoint) ? null : oooEndpoint.TrimEnd('/'),
            WebOrigin = string.IsNullOrWhiteSpace(webOrigin) ? null : webOrigin.TrimEnd('/'),
            WorkingTree = fullFolder,
        };
        bind.SaveToFolder(fullFolder);
        return EnsureResult.Created;
    }
}
