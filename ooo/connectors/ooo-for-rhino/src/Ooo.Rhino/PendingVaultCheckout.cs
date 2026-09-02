using System;

namespace Ooo.Rhino;

/// <summary>
/// Remembers the vault <c>Ooo</c> just created when the sheet still needs Save As
/// into that folder. <c>OooConnect</c> must join this vault instead of minting a second one.
/// </summary>
internal static class PendingVaultCheckout
{
    private static readonly object Gate = new();
    private static string? _projectId;
    private static string? _folder;
    private static string? _label;
    private static string? _endpoint;
    private static uint _docSerial;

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
            return _docSerial != 0 && _docSerial == docSerial;
    }

    public static void ClearIfMatches(string? projectId)
    {
        if (string.IsNullOrWhiteSpace(projectId)) return;
        lock (Gate)
        {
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
    }
}
