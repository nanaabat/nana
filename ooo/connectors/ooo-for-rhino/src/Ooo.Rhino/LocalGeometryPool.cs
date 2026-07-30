using System;
using System.IO;
using System.Security.Cryptography;
using System.Text;

namespace Ooo.Rhino;

/// <summary>
/// Per-machine geometry pool mirror under %LOCALAPPDATA%/Ooo/pool.
/// Survives hosted Core wipes (Render free disk) so OooRecover can still rebuild shapes.
/// </summary>
internal static class LocalGeometryPool
{
    private static readonly object Gate = new();

    internal static string Root => Path.Combine(OooLocalStore.Root, "pool");

    internal static string PathFor(string projectId, string contentHash)
    {
        var hex = contentHash.StartsWith("sha256:", StringComparison.Ordinal)
            ? contentHash.Substring("sha256:".Length)
            : contentHash;
        if (hex.Length < 4) throw new ArgumentException("content hash too short", nameof(contentHash));
        var safeProject = Sanitize(projectId);
        return Path.Combine(Root, safeProject, hex.Substring(0, 2), hex.Substring(2) + ".bin");
    }

    internal static void Put(string projectId, string contentHash, byte[] bytes)
    {
        if (string.IsNullOrWhiteSpace(projectId) || bytes is null || bytes.Length == 0) return;
        try
        {
            lock (Gate)
            {
                var path = PathFor(projectId, contentHash);
                var dir = Path.GetDirectoryName(path);
                if (!string.IsNullOrEmpty(dir))
                    Directory.CreateDirectory(dir);
                if (!File.Exists(path))
                    File.WriteAllBytes(path, bytes);
            }
        }
        catch
        {
            // best-effort — never block capture
        }
    }

    internal static bool TryGet(string projectId, string contentHash, out byte[] bytes)
    {
        bytes = Array.Empty<byte>();
        try
        {
            lock (Gate)
            {
                var path = PathFor(projectId, contentHash);
                if (!File.Exists(path)) return false;
                bytes = File.ReadAllBytes(path);
                return bytes.Length > 0;
            }
        }
        catch
        {
            return false;
        }
    }

    internal static bool Has(string projectId, string contentHash)
    {
        try
        {
            return File.Exists(PathFor(projectId, contentHash));
        }
        catch
        {
            return false;
        }
    }

    /// <summary>Verify bytes match the claimed hash (optional integrity check).</summary>
    internal static bool MatchesHash(byte[] bytes, string contentHash)
    {
        var hex = contentHash.StartsWith("sha256:", StringComparison.Ordinal)
            ? contentHash.Substring("sha256:".Length)
            : contentHash;
        using var sha = SHA256.Create();
        var hash = sha.ComputeHash(bytes);
        var sb = new StringBuilder(hash.Length * 2);
        foreach (var b in hash) sb.Append(b.ToString("x2"));
        return string.Equals(sb.ToString(), hex, StringComparison.OrdinalIgnoreCase);
    }

    private static string Sanitize(string projectId)
    {
        var chars = projectId.ToCharArray();
        for (var i = 0; i < chars.Length; i++)
        {
            var c = chars[i];
            if (!char.IsLetterOrDigit(c) && c != '_' && c != '-')
                chars[i] = '_';
        }
        return new string(chars);
    }
}
