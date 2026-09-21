using System;
using System.IO;

namespace Ooo.Client;

/// <summary>
/// On-disk layout for a local vault checkout (GitHub-shaped working tree).
/// <list type="bullet">
/// <item><c>.tv/</c> — TEROS (TV) vault home: cross-surface (Rhino, Desk, web, any sheet kind).</item>
/// <item><c>.gos/</c> — GOS geometry bind + local history (Desk/CLI share this).</item>
/// <item><c>.ooo/</c> — legacy Echo sidecar root; read for compat, do not write new homes here.</item>
/// </list>
/// </summary>
public static class LocalVaultLayout
{
    /// <summary>Canonical vault meta folder (TEROS / TV = git + GOS).</summary>
    public const string TvDirName = ".tv";

    /// <summary>Geometry Operating System local bind (Desk + CLI).</summary>
    public const string GosDirName = ".gos";

    /// <summary>Legacy Echo sidecar folder (read-only compat).</summary>
    public const string LegacyOooDirName = ".ooo";

    public const string VaultJsonFileName = "vault.json";
    public const string GosConfigFileName = "config.json";

    /// <summary>Preferred vault home path: <c>{folder}/.tv/vault.json</c>.</summary>
    public static string? TvVaultJsonPath(string? folderPath)
    {
        if (string.IsNullOrWhiteSpace(folderPath)) return null;
        try
        {
            return Path.Combine(Path.GetFullPath(folderPath), TvDirName, VaultJsonFileName);
        }
        catch
        {
            return null;
        }
    }

    /// <summary>Legacy home: <c>{folder}/.ooo/vault.json</c>.</summary>
    public static string? LegacyOooVaultJsonPath(string? folderPath)
    {
        if (string.IsNullOrWhiteSpace(folderPath)) return null;
        try
        {
            return Path.Combine(Path.GetFullPath(folderPath), LegacyOooDirName, VaultJsonFileName);
        }
        catch
        {
            return null;
        }
    }

    /// <summary>GOS bind: <c>{folder}/.gos/config.json</c>.</summary>
    public static string? GosConfigPath(string? folderPath)
    {
        if (string.IsNullOrWhiteSpace(folderPath)) return null;
        try
        {
            return Path.Combine(Path.GetFullPath(folderPath), GosDirName, GosConfigFileName);
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Resolve existing vault.json: prefer <c>.tv</c>, then legacy <c>.ooo</c>.
    /// Null when neither exists.
    /// </summary>
    public static string? ResolveExistingVaultJson(string? folderPath)
    {
        var tv = TvVaultJsonPath(folderPath);
        if (tv is not null && File.Exists(tv)) return tv;
        var legacy = LegacyOooVaultJsonPath(folderPath);
        if (legacy is not null && File.Exists(legacy)) return legacy;
        return null;
    }

    /// <summary>Per-sheet sidecar under <c>.tv</c>: <c>{dir}/.tv/{fileName}.json</c>.</summary>
    public static string? TvSheetSidecarPath(string? documentPath)
    {
        if (string.IsNullOrWhiteSpace(documentPath)) return null;
        var dir = Path.GetDirectoryName(documentPath);
        var fileName = Path.GetFileName(documentPath);
        if (string.IsNullOrEmpty(dir) || string.IsNullOrEmpty(fileName)) return null;
        return Path.Combine(dir, TvDirName, fileName + ".json");
    }

    /// <summary>Legacy per-sheet sidecar under <c>.ooo</c>.</summary>
    public static string? LegacyOooSheetSidecarPath(string? documentPath)
    {
        if (string.IsNullOrWhiteSpace(documentPath)) return null;
        var dir = Path.GetDirectoryName(documentPath);
        var fileName = Path.GetFileName(documentPath);
        if (string.IsNullOrEmpty(dir) || string.IsNullOrEmpty(fileName)) return null;
        return Path.Combine(dir, LegacyOooDirName, fileName + ".json");
    }

    /// <summary>
    /// Resolve existing sheet sidecar: <c>.tv</c> first, then <c>.ooo</c>.
    /// </summary>
    public static string? ResolveExistingSheetSidecar(string? documentPath)
    {
        var tv = TvSheetSidecarPath(documentPath);
        if (tv is not null && File.Exists(tv)) return tv;
        var legacy = LegacyOooSheetSidecarPath(documentPath);
        if (legacy is not null && File.Exists(legacy)) return legacy;
        return null;
    }

    /// <summary>
    /// True when the folder looks like Desktop, Downloads, or Documents root
    /// (not a named project checkout). Used by <c>Ooo</c> to create <c>Documents\Echo\&lt;Name&gt;</c>.
    /// </summary>
    public static bool IsLooseUserFolder(string? folderPath)
    {
        if (string.IsNullOrWhiteSpace(folderPath)) return true;
        try
        {
            var full = Path.GetFullPath(folderPath)
                .TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
            var name = Path.GetFileName(full);
            if (string.IsNullOrEmpty(name)) return true;

            if (name.Equals("Desktop", StringComparison.OrdinalIgnoreCase)
                || name.Equals("Downloads", StringComparison.OrdinalIgnoreCase)
                || name.Equals("Documents", StringComparison.OrdinalIgnoreCase)
                || name.Equals("My Documents", StringComparison.OrdinalIgnoreCase)
                || name.Equals("OneDrive", StringComparison.OrdinalIgnoreCase))
                return true;

            foreach (var known in new[]
                     {
                         Environment.SpecialFolder.Desktop,
                         Environment.SpecialFolder.DesktopDirectory,
                         Environment.SpecialFolder.MyDocuments,
                         Environment.SpecialFolder.UserProfile,
                     })
            {
                try
                {
                    var special = Environment.GetFolderPath(known)
                        .TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
                    if (string.Equals(full, special, StringComparison.OrdinalIgnoreCase))
                        return true;
                }
                catch
                {
                    // ignore
                }
            }

            try
            {
                var downloads = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
                    "Downloads");
                if (string.Equals(full, downloads, StringComparison.OrdinalIgnoreCase))
                    return true;
            }
            catch
            {
                // ignore
            }

            return false;
        }
        catch
        {
            return true;
        }
    }

    /// <summary>
    /// Canonical Dood library root: <c>Documents\Dood</c>.
    /// New vaults are folders under here; folder leaf name = vault display name.
    /// </summary>
    public static string DefaultDoodVaultsRoot()
    {
        var docs = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
        if (string.IsNullOrWhiteSpace(docs))
            docs = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        return Path.Combine(docs, "Dood");
    }

    /// <summary>Legacy Echo library (<c>Documents\Echo</c>) — read for old checkouts only.</summary>
    public static string LegacyEchoVaultsRoot()
    {
        var docs = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
        if (string.IsNullOrWhiteSpace(docs))
            docs = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        return Path.Combine(docs, "Echo");
    }

    /// <summary>
    /// Prefer <c>Documents\Dood</c>; keep using <c>Documents\Echo</c> if that library
    /// already exists and Dood does not (migration). New installs create Dood.
    /// </summary>
    public static string ResolveLibraryRoot()
    {
        var dood = DefaultDoodVaultsRoot();
        var echo = LegacyEchoVaultsRoot();
        try
        {
            if (Directory.Exists(dood)) return dood;
            if (Directory.Exists(echo)) return echo;
        }
        catch
        {
            // fall through
        }
        return dood;
    }

    /// <summary>Legacy alias — same as <see cref="ResolveLibraryRoot"/>.</summary>
    public static string DefaultEchoVaultsRoot() => ResolveLibraryRoot();

    /// <summary>Sanitize a vault folder name (no path separators). Never returns empty.</summary>
    public static string SanitizeFolderName(string? raw, string fallback = "Work")
    {
        var name = (raw ?? "").Trim();
        if (string.IsNullOrEmpty(name)) name = fallback;
        foreach (var c in Path.GetInvalidFileNameChars())
            name = name.Replace(c, '-');
        name = name.Trim('.', ' ', '-');
        if (string.IsNullOrEmpty(name)
            || name.Equals("Vault", StringComparison.OrdinalIgnoreCase)
            || name.Equals("Untitled vault", StringComparison.OrdinalIgnoreCase))
            name = fallback;
        return string.IsNullOrEmpty(name) ? "Work" : name;
    }
}
