using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ooo.Client;

/// <summary>
/// Per-sheet vault anchor beside the host document — ADR-012.
/// Canonical: <c>.tv/&lt;file&gt;.json</c>. Legacy read: <c>.ooo/&lt;file&gt;.json</c>.
/// </summary>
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

    [JsonPropertyName("esi_project_id")]
    public string? EsiProjectId { get; set; }

    [JsonPropertyName("membership_role")]
    public string? MembershipRole { get; set; }

    [JsonPropertyName("working_branch")]
    public string? WorkingBranch { get; set; }

    /// <summary>Active timeline on this sheet. Knife child sheets use a child timeline.</summary>
    [JsonPropertyName("timeline_id")]
    public string? TimelineId { get; set; }

    [JsonPropertyName("sheet_key")]
    public string? SheetKey { get; set; }

    [JsonPropertyName("actor_handle")]
    public string? ActorHandle { get; set; }

    [JsonPropertyName("tip_record_id")]
    public string? TipRecordId { get; set; }

    [JsonPropertyName("host_path")]
    public string? HostPath { get; set; }

    /// <summary>Timeline record id matching the last saved .3dm geometry (for land genesis).</summary>
    [JsonPropertyName("last_synced_record_id")]
    public string? LastSyncedRecordId { get; set; }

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

    /// <summary>Canonical per-file anchor: <c>{docDir}/.tv/{fileName}.json</c>.</summary>
    public static string? ConfigPathForDocument(string? documentPath)
        => LocalVaultLayout.TvSheetSidecarPath(documentPath);

    /// <summary>Legacy shared anchor (one per folder) — only used when <see cref="HostPath"/> matches.</summary>
    public static string? LegacyConfigPathForDocument(string? documentPath)
    {
        if (string.IsNullOrWhiteSpace(documentPath)) return null;
        var dir = Path.GetDirectoryName(documentPath);
        if (string.IsNullOrEmpty(dir)) return null;
        return Path.Combine(dir, LocalVaultLayout.LegacyOooDirName, "config.json");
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

        var existingSidecar = LocalVaultLayout.ResolveExistingSheetSidecar(documentPath);
        if (existingSidecar is not null)
            return TryLoadFromPath(documentPath, existingSidecar, requireHostPathMatch: true, out anchor);

        // Browser Download companion: tip.3dm.ooo.json beside the CAD file (no host_path yet).
        var companionPath = CompanionBindPathForDocument(documentPath);
        if (companionPath is not null && File.Exists(companionPath))
            return TryLoadFromPath(documentPath, companionPath, requireHostPathMatch: false, out anchor);

        var legacyPath = LegacyConfigPathForDocument(documentPath);
        if (legacyPath is not null && File.Exists(legacyPath))
            return TryLoadFromPath(documentPath, legacyPath, requireHostPathMatch: true, out anchor);

        return false;
    }

    /// <summary>Web Download vault-bind companion: <c>{docDir}/{fileName}.ooo.json</c>.</summary>
    public static string? CompanionBindPathForDocument(string? documentPath)
    {
        if (string.IsNullOrWhiteSpace(documentPath)) return null;
        var dir = Path.GetDirectoryName(documentPath);
        var fileName = Path.GetFileName(documentPath);
        if (string.IsNullOrEmpty(dir) || string.IsNullOrEmpty(fileName)) return null;
        return Path.Combine(dir, fileName + ".ooo.json");
    }

    private static bool TryLoadFromPath(
        string documentPath,
        string path,
        bool requireHostPathMatch,
        out VaultAnchor anchor)
    {
        anchor = new VaultAnchor();
        try
        {
            var json = File.ReadAllText(path);
            var parsed = JsonSerializer.Deserialize<VaultAnchor>(json, JsonOptions);
            if (parsed is null || string.IsNullOrWhiteSpace(parsed.VaultId)) return false;
            if (requireHostPathMatch)
            {
                if (!HostPathsEqual(parsed.HostPath, documentPath)) return false;
            }
            else if (!string.IsNullOrWhiteSpace(parsed.HostPath)
                     && !HostPathsEqual(parsed.HostPath, documentPath))
            {
                // Companion with a different host_path is stale.
                return false;
            }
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

    /// <summary>Local sheet discovered beside a document (same vault folder / knife parent).</summary>
    public sealed class LocalSheet
    {
        public string Path { get; init; } = "";
        public string Label { get; init; } = "";
        public string VaultId { get; init; } = "";
    }

    /// <summary>
    /// Sheets for a vault near this document: per-file <c>.tv/*.json</c> (and legacy <c>.ooo</c>)
    /// anchors, knife parent, and the open path. Used by History vault/sheet switcher.
    /// </summary>
    public static IReadOnlyList<LocalSheet> FindLocalSheets(string? nearDocumentPath, string? vaultId)
    {
        var results = new List<LocalSheet>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        void TryAdd(string? path, string? sheetVaultId)
        {
            if (string.IsNullOrWhiteSpace(path) || !File.Exists(path)) return;
            string full;
            try { full = Path.GetFullPath(path); }
            catch { return; }
            if (!seen.Add(full)) return;
            if (!string.IsNullOrWhiteSpace(vaultId)
                && !string.IsNullOrWhiteSpace(sheetVaultId)
                && !string.Equals(sheetVaultId, vaultId, StringComparison.Ordinal))
                return;

            results.Add(new LocalSheet
            {
                Path = full,
                Label = Path.GetFileName(full),
                VaultId = sheetVaultId?.Trim() ?? vaultId?.Trim() ?? "",
            });
        }

        void ScanMetaDir(string metaDir)
        {
            if (!Directory.Exists(metaDir)) return;
            foreach (var jsonPath in Directory.EnumerateFiles(metaDir, "*.json"))
            {
                try
                {
                    var name = Path.GetFileName(jsonPath);
                    if (string.Equals(name, LocalVaultLayout.VaultJsonFileName, StringComparison.OrdinalIgnoreCase)
                        || string.Equals(name, "config.json", StringComparison.OrdinalIgnoreCase))
                        continue;
                    var parsed = JsonSerializer.Deserialize<VaultAnchor>(
                        File.ReadAllText(jsonPath), JsonOptions);
                    if (parsed is null || string.IsNullOrWhiteSpace(parsed.VaultId)) continue;
                    TryAdd(parsed.HostPath, parsed.VaultId);
                    TryAdd(parsed.KnifeFromHostPath, parsed.VaultId);
                }
                catch
                {
                    // Skip corrupt anchors.
                }
            }
        }

        if (string.IsNullOrWhiteSpace(nearDocumentPath))
            return results;

        if (TryLoad(nearDocumentPath, out var current))
        {
            TryAdd(nearDocumentPath, current.VaultId);
            TryAdd(current.KnifeFromHostPath, current.VaultId);
        }
        else
        {
            TryAdd(nearDocumentPath, vaultId);
        }

        var dir = Path.GetDirectoryName(nearDocumentPath);
        if (string.IsNullOrEmpty(dir))
            return results.OrderBy(s => s.Label, StringComparer.OrdinalIgnoreCase).ToList();

        ScanMetaDir(Path.Combine(dir, LocalVaultLayout.TvDirName));
        ScanMetaDir(Path.Combine(dir, LocalVaultLayout.LegacyOooDirName));

        try
        {
            foreach (var threeDm in Directory.EnumerateFiles(dir, "*.3dm"))
            {
                if (TryLoad(threeDm, out var a))
                    TryAdd(threeDm, a.VaultId);
            }
        }
        catch
        {
            // Directory enumeration is best-effort.
        }

        return results.OrderBy(s => s.Label, StringComparer.OrdinalIgnoreCase).ToList();
    }
}
