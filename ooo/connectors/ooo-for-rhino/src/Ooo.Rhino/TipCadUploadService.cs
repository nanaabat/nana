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
/// sheet from disk on a worker thread, then CAS-uploads if the file or tip record changed.
/// </summary>
internal static class TipCadUploadService
{
    private static int _uploadBusy;
    private const long MaxTipBytes = 80L * 1024 * 1024;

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

        // Capture paths only (instant). Never call Write3dmFile here.
        var sheetPath = FirstExistingPath(
            preferSavedSheetPath,
            doc?.Path,
            session.ConnectedDocumentPath);

        if (string.IsNullOrWhiteSpace(sheetPath))
        {
            // Untitled / unsaved: Chronicle Download needs a real file on disk.
            RhinoApp.InvokeOnUiThread(new Action(() =>
                OooLog.Info(
                    "OOO: tip CAD skipped - save the .3dm to disk (File > Save), "
                    + "then Save or Seal again for Chronicle Download.")));
            return;
        }

        var vaultId = session.ProjectId!;
        var sessionEsi = session.EsiProjectId;
        var filename = Path.GetFileName(sheetPath!) ?? "tip.3dm";
        var record = string.IsNullOrWhiteSpace(recordId) ? null : recordId!.Trim();
        var msg = string.IsNullOrWhiteSpace(label)
            ? $"Tip CAD {filename}"
            : $"Tip CAD: {label}";
        var lastHash = session.LastUploadedTipCadHash;
        var lastRecord = session.LastUploadedTipCadRecordId;
        var docTitle = string.IsNullOrWhiteSpace(label) ? filename : label!;

        // One background upload at a time per process (Save spam must not stack).
        if (Interlocked.CompareExchange(ref _uploadBusy, 1, 0) != 0) return;

        _ = Task.Run(async () =>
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

                if (info.Length <= 0 || info.Length > MaxTipBytes)
                {
                    if (info.Length > MaxTipBytes)
                    {
                        RhinoApp.InvokeOnUiThread(new Action(() =>
                            OooLog.Info(
                                $"OOO: tip CAD skip - file is {info.Length / (1024 * 1024)} MB "
                                + "(max 80 MB). Use Desktop GOS Seal for larger sheets.")));
                    }
                    return;
                }

                // Cheap fingerprint before reading megabytes.
                var fingerprint = $"{info.Length}:{info.LastWriteTimeUtc.Ticks}";
                var sameFile = string.Equals(lastHash, fingerprint, StringComparison.Ordinal)
                    || string.Equals(session.LastUploadedTipCadHash, fingerprint, StringComparison.Ordinal);
                var sameRecord = string.IsNullOrWhiteSpace(record)
                    || string.Equals(lastRecord, record, StringComparison.Ordinal)
                    || string.Equals(session.LastUploadedTipCadRecordId, record, StringComparison.Ordinal);

                // Skip only when file and tip record are unchanged.
                if (sameFile && sameRecord) return;

                byte[] tipBytes;
                try
                {
                    tipBytes = File.ReadAllBytes(sheetPath);
                }
                catch (Exception ex)
                {
                    RhinoApp.InvokeOnUiThread(new Action(() =>
                        OooLog.Info($"OOO: tip CAD read failed - {ex.Message}")));
                    return;
                }

                if (tipBytes.Length == 0) return;

                await EsiPlatformClient.TryRefreshAccessTokenAsync().ConfigureAwait(false);

                var esiProjectId = EsiPlatformClient.ResolveEsiProjectId(vaultId, sessionEsi);
                if (string.IsNullOrWhiteSpace(esiProjectId))
                {
                    var link = await EsiPlatformClient.LinkVaultAsync(vaultId, docTitle)
                        .ConfigureAwait(false);
                    esiProjectId = link?.EsiProjectId
                        ?? EsiPlatformClient.ResolveEsiProjectId(vaultId, null);
                }

                if (string.IsNullOrWhiteSpace(esiProjectId))
                {
                    RhinoApp.InvokeOnUiThread(new Action(() =>
                        OooLog.Info(
                            "OOO: tip CAD skipped - vault not linked to Esi yet. "
                            + "Run OooConnect, then Save again.")));
                    return;
                }

                // Mark stamp before upload so a second Save during upload is a no-op.
                session.LastUploadedTipCadHash = fingerprint;
                session.LastUploadedTipCadRecordId = record;
                session.EsiProjectId = esiProjectId;

                await EsiPlatformClient.UploadTipCadAsync(
                        esiProjectId!,
                        tipBytes,
                        filename,
                        record,
                        msg)
                    .ConfigureAwait(false);

                RhinoApp.InvokeOnUiThread(new Action(() =>
                    OooLog.Info(
                        $"OOO: tip CAD mirrored for Chronicle Download ({filename}).")));
            }
            catch (Exception ex)
            {
                // Clear stamp so the next Save retries.
                try
                {
                    session.LastUploadedTipCadHash = null;
                    session.LastUploadedTipCadRecordId = null;
                }
                catch
                {
                    /* ignore */
                }
                RhinoApp.InvokeOnUiThread(new Action(() =>
                    OooLog.Info($"OOO: tip CAD mirror failed - {ex.Message}")));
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
