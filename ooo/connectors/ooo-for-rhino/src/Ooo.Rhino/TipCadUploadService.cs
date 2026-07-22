using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;
using Rhino.FileIO;

namespace Ooo.Rhino;

/// <summary>
/// Background tip CAD mirror for Chronicle Download.
/// Prefer reading an already-saved .3dm (no Write3dm). For Untitled docs, export a
/// temp .3dm on Rhino Idle (never mid-command) then upload off the UI thread.
/// </summary>
internal static class TipCadUploadService
{
    private static int _uploadBusy;
    private static int _idleHooked;
    private static readonly object PendingGate = new();
    private static PendingTip? _pending;
    private static DiskTipRetry? _diskRetry;
    private const long MaxTipBytes = 80L * 1024 * 1024;

    private sealed class PendingTip
    {
        public uint DocSerial;
        public string VaultId = "";
        public string? SessionEsi;
        public string? RecordId;
        public string? Label;
        public string? PreferSavedSheetPath;
        public string? ConnectedDocumentPath;
    }

    private sealed class DiskTipRetry
    {
        public DocumentSession Session = null!;
        public string SheetPath = "";
        public string? RecordId;
        public string? Label;
        public string FilenameHint = "tip.3dm";
        public bool DeleteAfterUpload;
        public string? FingerprintOverride;
    }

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

        var sheetPath = FirstExistingPath(
            preferSavedSheetPath,
            doc?.Path,
            session.ConnectedDocumentPath);

        // Fast path: sheet already on disk. Never Write3dm.
        if (!string.IsNullOrWhiteSpace(sheetPath))
        {
            StartDiskUpload(
                session,
                sheetPath!,
                recordId,
                label,
                ConnectService.VaultTitleFromDocument(doc)
                    ?? Path.GetFileName(sheetPath!)
                    ?? "tip.3dm");
            return;
        }

        // Untitled / unsaved: need a live RhinoDoc to export on Idle.
        if (doc is null)
        {
            RhinoApp.InvokeOnUiThread(new Action(() =>
                OooLog.Debug(
                    "OOO: tip CAD waiting - Untitled needs an open Rhino document to export.")));
            return;
        }

        lock (PendingGate)
        {
            _pending = new PendingTip
            {
                DocSerial = doc.RuntimeSerialNumber,
                VaultId = session.ProjectId!,
                SessionEsi = session.EsiProjectId,
                RecordId = string.IsNullOrWhiteSpace(recordId) ? null : recordId!.Trim(),
                Label = label,
                PreferSavedSheetPath = preferSavedSheetPath,
                ConnectedDocumentPath = session.ConnectedDocumentPath,
            };
        }

        // Register Idle from the UI thread (safe when called from a worker).
        RhinoApp.InvokeOnUiThread(new Action(() =>
        {
            if (Interlocked.CompareExchange(ref _idleHooked, 1, 0) == 0)
                RhinoApp.Idle += OnIdleExportUntitled;
        }));
    }

    private static void OnIdleExportUntitled(object? sender, EventArgs e)
    {
        PendingTip? pending;
        lock (PendingGate)
        {
            pending = _pending;
            _pending = null;
        }

        if (pending is null)
        {
            RhinoApp.Idle -= OnIdleExportUntitled;
            Interlocked.Exchange(ref _idleHooked, 0);
            return;
        }

        var session = DocumentSession.ForDocument(pending.DocSerial);
        if (session.CommandCaptureDepth > 0)
        {
            // Still modeling: put the request back and wait for the next idle.
            lock (PendingGate)
            {
                _pending ??= pending;
            }
            return;
        }

        RhinoApp.Idle -= OnIdleExportUntitled;
        Interlocked.Exchange(ref _idleHooked, 0);

        // Path may have appeared (user Saved while we waited).
        var diskPath = FirstExistingPath(
            pending.PreferSavedSheetPath,
            RhinoDoc.FromRuntimeSerialNumber(pending.DocSerial)?.Path,
            pending.ConnectedDocumentPath,
            session.ConnectedDocumentPath);
        if (!string.IsNullOrWhiteSpace(diskPath))
        {
            StartDiskUpload(
                session,
                diskPath!,
                pending.RecordId,
                pending.Label,
                Path.GetFileName(diskPath!) ?? "tip.3dm");
            return;
        }

        var activeDoc = RhinoDoc.FromRuntimeSerialNumber(pending.DocSerial);
        if (activeDoc is null) return;
        if (string.IsNullOrWhiteSpace(session.ProjectId)
            || !string.Equals(session.ProjectId, pending.VaultId, StringComparison.Ordinal))
            return;

        var filename = UntitledTipFilename(activeDoc);
        var tmp = Path.Combine(
            Path.GetTempPath(),
            "ooo-tip-cad",
            $"{pending.VaultId}-{Guid.NewGuid():N}.3dm");

        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(tmp)!);
            var opts = new FileWriteOptions { SuppressDialogBoxes = true };
            if (!activeDoc.Write3dmFile(tmp, opts) || !File.Exists(tmp))
            {
                OooLog.Debug("OOO: tip CAD Untitled export failed (Write3dmFile).");
                return;
            }
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO: tip CAD Untitled export failed - {ex.Message}");
            try { if (File.Exists(tmp)) File.Delete(tmp); } catch { /* ignore */ }
            return;
        }

        // Upload off the UI thread; delete temp when done.
        StartDiskUpload(
            session,
            tmp,
            pending.RecordId,
            pending.Label,
            filename,
            deleteAfterUpload: true,
            fingerprintOverride: UntitledFingerprint(activeDoc, pending.RecordId));
    }

    private static string UntitledTipFilename(RhinoDoc doc)
    {
        var title = ConnectService.VaultTitleFromDocument(doc)?.Trim();
        if (string.IsNullOrWhiteSpace(title)
            || string.Equals(title, "Untitled", StringComparison.OrdinalIgnoreCase)
            || string.Equals(title, "(unsaved)", StringComparison.OrdinalIgnoreCase))
        {
            return "Untitled.3dm";
        }

        foreach (var c in Path.GetInvalidFileNameChars())
            title = title!.Replace(c, '_');
        if (!title!.EndsWith(".3dm", StringComparison.OrdinalIgnoreCase))
            title += ".3dm";
        return title;
    }

    private static string UntitledFingerprint(RhinoDoc doc, string? recordId)
    {
        var head = DocumentSession.ForDocument(doc.RuntimeSerialNumber).TimelineHead ?? "";
        var count = 0;
        try { count = doc.Objects.Count; } catch { /* ignore */ }
        return $"untitled:{head}:{count}:{recordId ?? ""}";
    }

    private static void StartDiskUpload(
        DocumentSession session,
        string sheetPath,
        string? recordId,
        string? label,
        string filenameHint,
        bool deleteAfterUpload = false,
        string? fingerprintOverride = null)
    {
        var vaultId = session.ProjectId;
        if (string.IsNullOrWhiteSpace(vaultId)) return;

        var sessionEsi = session.EsiProjectId;
        var filename = string.IsNullOrWhiteSpace(filenameHint)
            ? (Path.GetFileName(sheetPath) ?? "tip.3dm")
            : filenameHint.Trim();
        var record = string.IsNullOrWhiteSpace(recordId) ? null : recordId!.Trim();
        var msg = string.IsNullOrWhiteSpace(label)
            ? $"Tip CAD {filename}"
            : $"Tip CAD: {label}";
        var lastHash = session.LastUploadedTipCadHash;
        var lastRecord = session.LastUploadedTipCadRecordId;
        var docTitle = string.IsNullOrWhiteSpace(label) ? filename : label!;

        if (Interlocked.CompareExchange(ref _uploadBusy, 1, 0) != 0)
        {
            // Do not drop: queue one retry so Seal/Save while busy still reaches Chronicle.
            lock (PendingGate)
            {
                if (_diskRetry?.DeleteAfterUpload == true
                    && !string.IsNullOrWhiteSpace(_diskRetry.SheetPath)
                    && !string.Equals(_diskRetry.SheetPath, sheetPath, StringComparison.OrdinalIgnoreCase))
                {
                    try { if (File.Exists(_diskRetry.SheetPath)) File.Delete(_diskRetry.SheetPath); }
                    catch { /* ignore */ }
                }

                _diskRetry = new DiskTipRetry
                {
                    Session = session,
                    SheetPath = sheetPath,
                    RecordId = recordId,
                    Label = label,
                    FilenameHint = filenameHint,
                    DeleteAfterUpload = deleteAfterUpload,
                    FingerprintOverride = fingerprintOverride,
                };
            }
            return;
        }

        _ = Task.Run(async () =>
        {
            try
            {
                await RunDiskUploadAsync(
                        session,
                        sheetPath,
                        record,
                        filename,
                        msg,
                        docTitle,
                        lastHash,
                        lastRecord,
                        sessionEsi,
                        vaultId!,
                        fingerprintOverride)
                    .ConfigureAwait(false);
            }
            finally
            {
                if (deleteAfterUpload)
                {
                    try { if (File.Exists(sheetPath)) File.Delete(sheetPath); } catch { /* ignore */ }
                }

                DiskTipRetry? retry = null;
                lock (PendingGate)
                {
                    retry = _diskRetry;
                    _diskRetry = null;
                }

                Interlocked.Exchange(ref _uploadBusy, 0);

                if (retry is not null)
                {
                    StartDiskUpload(
                        retry.Session,
                        retry.SheetPath,
                        retry.RecordId,
                        retry.Label,
                        retry.FilenameHint,
                        retry.DeleteAfterUpload,
                        retry.FingerprintOverride);
                }
            }
        });
    }

    private static async Task RunDiskUploadAsync(
        DocumentSession session,
        string sheetPath,
        string? record,
        string filename,
        string msg,
        string docTitle,
        string? lastHash,
        string? lastRecord,
        string? sessionEsi,
        string vaultId,
        string? fingerprintOverride)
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
                    RhinoApp.WriteLine(
                        $"OOO: tip CAD skip - file is {info.Length / (1024 * 1024)} MB "
                        + "(max 80 MB). Use Desktop GOS Seal for larger sheets.")));
            }
            return;
        }

        var fingerprint = fingerprintOverride
            ?? $"{info.Length}:{info.LastWriteTimeUtc.Ticks}";
        var sameFile = string.Equals(lastHash, fingerprint, StringComparison.Ordinal)
            || string.Equals(session.LastUploadedTipCadHash, fingerprint, StringComparison.Ordinal);
        var sameRecord = string.IsNullOrWhiteSpace(record)
            || string.Equals(lastRecord, record, StringComparison.Ordinal)
            || string.Equals(session.LastUploadedTipCadRecordId, record, StringComparison.Ordinal);

        // Only skip when a prior attempt actually succeeded (hash set after upload).
        if (sameFile && sameRecord) return;

        byte[] tipBytes;
        try
        {
            tipBytes = File.ReadAllBytes(sheetPath);
        }
        catch (Exception ex)
        {
            RhinoApp.InvokeOnUiThread(new Action(() =>
                RhinoApp.WriteLine($"OOO: tip CAD read failed - {ex.Message}")));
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
                RhinoApp.WriteLine(
                    "OOO: tip CAD skipped - vault not linked to Esi yet. "
                    + "Run OooConnect, then Save or Seal again.")));
            return;
        }

        session.EsiProjectId = esiProjectId;

        try
        {
            await EsiPlatformClient.UploadTipCadAsync(
                    esiProjectId!,
                    tipBytes,
                    filename,
                    record,
                    msg)
                .ConfigureAwait(false);

            // Mark success only after Chronicle commit returns OK.
            session.LastUploadedTipCadHash = fingerprint;
            session.LastUploadedTipCadRecordId = record;

            RhinoApp.InvokeOnUiThread(new Action(() =>
                RhinoApp.WriteLine(
                    $"OOO: tip CAD mirrored for Chronicle Download ({filename}).")));
        }
        catch (Exception ex)
        {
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
                RhinoApp.WriteLine($"OOO: tip CAD mirror failed - {ex.Message}")));
        }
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
