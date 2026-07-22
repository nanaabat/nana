using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Background tip CAD mirror for Chronicle Download.
/// Never Write3dm / never block Save or modeling: only reads the already-saved
/// sheet from disk on a worker thread, then uploads if the file changed.
/// </summary>
internal static class TipCadUploadService
{
    private static int _uploadBusy;

    /// <param name="preferSavedSheetPath">
    /// When set (normal Save), only that path is read. No second Rhino export.
    /// </param>
    internal static void UploadTipCadFireAndForget(
        DocumentSession session,
        RhinoDoc? doc,
        string? recordId,
        string? label = null,
        string? preferSavedSheetPath = null)
    {
        if (!EsiPlatformClient.IsConfigured) return;
        if (string.IsNullOrWhiteSpace(session.ProjectId)) return;

        var esiProjectId = EsiPlatformClient.ResolveEsiProjectId(session.ProjectId, session.EsiProjectId);
        if (string.IsNullOrWhiteSpace(esiProjectId)) return;

        // Capture paths only (instant). Never call Write3dmFile here.
        var sheetPath = FirstExistingPath(
            preferSavedSheetPath,
            doc?.Path,
            session.ConnectedDocumentPath);

        if (string.IsNullOrWhiteSpace(sheetPath))
        {
            // Untitled / unsaved: skip. Do not export a second .3dm (lags Rhino).
            return;
        }

        var filename = Path.GetFileName(sheetPath!) ?? "tip.3dm";
        var record = recordId;
        var msg = string.IsNullOrWhiteSpace(label)
            ? $"Tip CAD {filename}"
            : $"Tip CAD: {label}";
        var lastHash = session.LastUploadedTipCadHash;

        // One background upload at a time per process (Save spam must not stack).
        if (Interlocked.CompareExchange(ref _uploadBusy, 1, 0) != 0) return;

        _ = Task.Run(() =>
        {
            try
            {
                if (!File.Exists(sheetPath)) return;

                FileInfo info;
                try
                {
                    info = new FileInfo(sheetPath);
                }
                catch
                {
                    return;
                }

                if (info.Length <= 0 || info.Length > 28L * 1024 * 1024) return;

                // Cheap fingerprint before reading megabytes.
                var fingerprint = $"{info.Length}:{info.LastWriteTimeUtc.Ticks}";
                if (string.Equals(lastHash, fingerprint, StringComparison.Ordinal)
                    || string.Equals(session.LastUploadedTipCadHash, fingerprint, StringComparison.Ordinal))
                {
                    return;
                }

                byte[] tipBytes;
                try
                {
                    tipBytes = File.ReadAllBytes(sheetPath);
                }
                catch
                {
                    return;
                }

                if (tipBytes.Length == 0) return;

                // Mark stamp before upload so a second Save during upload is a no-op.
                session.LastUploadedTipCadHash = fingerprint;
                EsiPlatformClient.UploadTipCadFireAndForget(
                    esiProjectId!,
                    tipBytes,
                    filename,
                    record,
                    msg);
            }
            catch
            {
                // tip mirror must never affect modeling
            }
            finally
            {
                Interlocked.Exchange(ref _uploadBusy, 0);
            }
        });
    }

    private static string? FirstExistingPath(params string?[] candidates)
    {
        foreach (var c in candidates)
        {
            var p = c?.Trim();
            if (string.IsNullOrWhiteSpace(p)) continue;
            try
            {
                if (File.Exists(p)) return p;
            }
            catch
            {
                /* ignore */
            }
        }

        return null;
    }
}
