using System;
using System.IO;
using System.Text.Json;

namespace Ooo.Rhino;

/// <summary>
/// Remembers the vault <c>Ooo</c> just created when the sheet still needs Save As
/// into that folder. <c>OooConnect</c> must join this vault instead of minting a second one.
/// Survives Rhino restarts via a small file under LocalAppData.
/// </summary>
internal static class PendingVaultCheckout
{
    private static readonly object Gate = new();
    private static string? _projectId;
    private static string? _folder;
    private static string? _label;
    private static string? _endpoint;
    private static uint _docSerial;
    private static DateTimeOffset _createdAtUtc;

    private sealed class DiskState
    {
        public string? ProjectId { get; set; }
        public string? Folder { get; set; }
        public string? Label { get; set; }
        public string? Endpoint { get; set; }
        public uint DocSerial { get; set; }
        public DateTimeOffset CreatedAtUtc { get; set; }
    }

    private static string DiskPath()
    {
        var root = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Ooo");
        return Path.Combine(root, "pending-vault-checkout.json");
    }

    public static void Set(
        string projectId,
        string folder,
        string label,
        string endpoint,
        uint docSerial)
    {
        if (string.IsNullOrWhiteSpace(projectId) || string.IsNullOrWhiteSpace(folder))
            return;
        lock (Gate)
        {
            _projectId = projectId.Trim();
            _folder = folder.Trim();
            _label = string.IsNullOrWhiteSpace(label) ? null : label.Trim();
            _endpoint = string.IsNullOrWhiteSpace(endpoint) ? null : endpoint.Trim();
            _docSerial = docSerial;
            _createdAtUtc = DateTimeOffset.UtcNow;
            TryWriteDiskUnlocked();
        }
    }

    public static bool TryGet(
        out string projectId,
        out string folder,
        out string? label,
        out string? endpoint)
    {
        lock (Gate)
        {
            EnsureLoadedUnlocked();
            projectId = _projectId ?? "";
            folder = _folder ?? "";
            label = _label;
            endpoint = _endpoint;
            return !string.IsNullOrWhiteSpace(projectId) && !string.IsNullOrWhiteSpace(folder);
        }
    }

    public static bool MatchesDocument(uint docSerial)
    {
        lock (Gate)
        {
            EnsureLoadedUnlocked();
            return _docSerial != 0 && _docSerial == docSerial;
        }
    }

    public static void ClearIfMatches(string? projectId)
    {
        if (string.IsNullOrWhiteSpace(projectId)) return;
        lock (Gate)
        {
            EnsureLoadedUnlocked();
            if (string.Equals(_projectId, projectId, StringComparison.Ordinal))
                ClearUnlocked();
        }
    }

    public static void Clear()
    {
        lock (Gate) ClearUnlocked();
    }

    private static void ClearUnlocked()
    {
        _projectId = null;
        _folder = null;
        _label = null;
        _endpoint = null;
        _docSerial = 0;
        _createdAtUtc = default;
        TryDeleteDisk();
    }

    private static void EnsureLoadedUnlocked()
    {
        if (!string.IsNullOrWhiteSpace(_projectId)) return;
        TryReadDiskUnlocked();
    }

    private static void TryWriteDiskUnlocked()
    {
        try
        {
            var path = DiskPath();
            var dir = Path.GetDirectoryName(path);
            if (!string.IsNullOrEmpty(dir))
                Directory.CreateDirectory(dir);
            var state = new DiskState
            {
                ProjectId = _projectId,
                Folder = _folder,
                Label = _label,
                Endpoint = _endpoint,
                DocSerial = _docSerial,
                CreatedAtUtc = _createdAtUtc,
            };
            File.WriteAllText(path, JsonSerializer.Serialize(state));
        }
        catch
        {
            // best-effort
        }
    }

    private static void TryReadDiskUnlocked()
    {
        try
        {
            var path = DiskPath();
            if (!File.Exists(path)) return;
            var state = JsonSerializer.Deserialize<DiskState>(File.ReadAllText(path));
            if (state is null || string.IsNullOrWhiteSpace(state.ProjectId) || string.IsNullOrWhiteSpace(state.Folder))
            {
                TryDeleteDisk();
                return;
            }
            // Expire after 7 days so a forgotten pending cannot hijack Connect forever.
            if (state.CreatedAtUtc != default
                && DateTimeOffset.UtcNow - state.CreatedAtUtc > TimeSpan.FromDays(7))
            {
                TryDeleteDisk();
                return;
            }
            _projectId = state.ProjectId.Trim();
            _folder = state.Folder.Trim();
            _label = string.IsNullOrWhiteSpace(state.Label) ? null : state.Label.Trim();
            _endpoint = string.IsNullOrWhiteSpace(state.Endpoint) ? null : state.Endpoint.Trim();
            _docSerial = state.DocSerial;
            _createdAtUtc = state.CreatedAtUtc;
        }
        catch
        {
            // best-effort
        }
    }

    private static void TryDeleteDisk()
    {
        try
        {
            var path = DiskPath();
            if (File.Exists(path))
                File.Delete(path);
        }
        catch
        {
            // best-effort
        }
    }
}
