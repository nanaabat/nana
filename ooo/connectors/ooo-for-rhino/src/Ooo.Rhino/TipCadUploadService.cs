using System;
using System.Collections.Generic;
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
        if (!EsiPlatformClient.IsConfigured || OooRhinoPlugin.Instance.LocalDevOverrideActive)
        {
            var reason = OooRhinoPlugin.Instance.LocalDevOverrideActive
                ? "local Core override active"
                : "Esi not configured";
            WriteLine($"OOO: tip CAD skipped - {reason}.");
            SealChroniclePackage.ReportTipFailed(reason, recordId);
            return;
        }

        if (string.IsNullOrWhiteSpace(session.ProjectId))
        {
            WriteLine("OOO: tip CAD skipped - no vault id on session (Connect first (dc)).");
            SealChroniclePackage.ReportTipFailed("no vault id (Connect first (dc))", recordId);
            return;
        }

        var sheetPath = FirstExistingPath(
            preferSavedSheetPath,
            doc?.Path,
            session.ConnectedDocumentPath);

        // Dual-laptop: tip .3dm must carry embedded vault_id so Download → Connect (dc) rejoins.
        if (doc is not null)
            StampVaultIdentity(doc, session);

        // Fast path: sheet already on disk. Prefer stamped bytes when disk tip lacks identity.
        if (!string.IsNullOrWhiteSpace(sheetPath))
        {
            // Prefer on-disk filename WITH .3dm. Never use VaultTitleFromDocument here:
            // that strips the extension and Chronicle Download saved as Type: File (BAA).
            var filenameHint = EnsureTipCadFilename(
                Path.GetFileName(sheetPath!),
                doc);
            if (doc is not null && !FileHasVaultIdentity(sheetPath!, session.ProjectId!))
            {
                var stamped = TryExportStampedTip(doc, session.ProjectId!);
                if (!string.IsNullOrWhiteSpace(stamped))
                {
                    StartDiskUpload(
                        session,
                        stamped!,
                        recordId,
                        label,
                        filenameHint,
                        deleteAfterUpload: true,
                        fingerprintOverride: null);
                    return;
                }
            }

            StartDiskUpload(
                session,
                sheetPath!,
                recordId,
                label,
                filenameHint);
            return;
        }

        // Untitled / unsaved: need a live RhinoDoc to export on Idle.
        if (doc is null)
        {
            WriteLine(
                "OOO: tip CAD waiting - Untitled needs an open Rhino document to export.");
            SealChroniclePackage.ReportTipFailed("Untitled needs an open document", recordId);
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
        if (activeDoc is null)
        {
            WriteLine("OOO: tip CAD skipped - document closed before Untitled export.");
            SealChroniclePackage.ReportTipFailed("document closed before Untitled export", pending.RecordId);
            return;
        }

        if (string.IsNullOrWhiteSpace(session.ProjectId)
            || !string.Equals(session.ProjectId, pending.VaultId, StringComparison.Ordinal))
        {
            WriteLine("OOO: tip CAD skipped - vault session changed before Untitled export.");
            SealChroniclePackage.ReportTipFailed("vault session changed before Untitled export", pending.RecordId);
            return;
        }

        var filename = UntitledTipFilename(activeDoc);
        var tmp = Path.Combine(
            Path.GetTempPath(),
            "ooo-tip-cad",
            $"{pending.VaultId}-{Guid.NewGuid():N}.3dm");

        try
        {
            StampVaultIdentity(activeDoc, session);
            Directory.CreateDirectory(Path.GetDirectoryName(tmp)!);
            var opts = new FileWriteOptions { SuppressDialogBoxes = true };
            if (!activeDoc.Write3dmFile(tmp, opts) || !File.Exists(tmp))
            {
                WriteLine("OOO: tip CAD Untitled export failed (Write3dmFile).");
                SealChroniclePackage.ReportTipFailed("Untitled Write3dmFile failed", pending.RecordId);
                return;
            }
        }
        catch (Exception ex)
        {
            WriteLine($"OOO: tip CAD Untitled export failed - {ex.Message}");
            SealChroniclePackage.ReportTipFailed(ex.Message, pending.RecordId);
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
            || string.Equals(title, "(unsaved)", StringComparison.OrdinalIgnoreCase)
            || string.Equals(title, "Untitled vault", StringComparison.OrdinalIgnoreCase))
        {
            return "Untitled.3dm";
        }

        return EnsureTipCadFilename(title, doc);
    }

    /// <summary>Chronicle Download needs a real extension (Windows "Type: File" otherwise).</summary>
    private static string EnsureTipCadFilename(string? hint, RhinoDoc? doc)
    {
        var name = (hint ?? "").Trim();
        if (string.IsNullOrWhiteSpace(name)
            && doc is not null
            && !string.IsNullOrWhiteSpace(doc.Path))
        {
            name = Path.GetFileName(doc.Path) ?? "";
        }
        if (string.IsNullOrWhiteSpace(name))
            name = "tip.3dm";
        foreach (var c in Path.GetInvalidFileNameChars())
            name = name.Replace(c, '_');
        name = name.Trim().TrimStart('.');
        if (string.IsNullOrWhiteSpace(name))
            name = "tip.3dm";
        if (!Path.HasExtension(name))
            name += ".3dm";
        return name;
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
        if (string.IsNullOrWhiteSpace(vaultId))
        {
            WriteLine("OOO: tip CAD skipped - empty vault id.");
            return;
        }

        var sessionEsi = session.EsiProjectId;
        var filename = EnsureTipCadFilename(
            string.IsNullOrWhiteSpace(filenameHint)
                ? Path.GetFileName(sheetPath)
                : filenameHint.Trim(),
            doc: null);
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
            WriteLine("OOO: tip CAD queued - upload already in flight.");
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
                        fingerprintOverride,
                        deleteAfterUpload)
                    .ConfigureAwait(false);
            }
            finally
            {
                // Keep temp until commit succeeds (Dropbox/LFS pattern). Deletion happens
                // after ReportTipOk or when a later flush removes a durable-outbox copy.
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
        string? fingerprintOverride,
        bool deleteAfterUpload = false)
    {
        if (!File.Exists(sheetPath))
        {
            WriteLine($"OOO: tip CAD skipped - file missing ({sheetPath}).");
            SealChroniclePackage.ReportTipFailed("file missing", record);
            return;
        }

        FileInfo info;
        try
        {
            info = new FileInfo(sheetPath);
        }
        catch (Exception ex)
        {
            WriteLine($"OOO: tip CAD skipped - cannot stat file ({ex.Message}).");
            SealChroniclePackage.ReportTipFailed(ex.Message, record);
            return;
        }

        if (info.Length <= 0)
        {
            WriteLine("OOO: tip CAD skipped - empty file.");
            SealChroniclePackage.ReportTipFailed("empty file", record);
            return;
        }

        if (info.Length > MaxTipBytes)
        {
            WriteLine(
                $"OOO: tip CAD skip - file is {info.Length / (1024 * 1024)} MB "
                + "(max 80 MB). Use Desktop GOS Seal for larger sheets.");
            SealChroniclePackage.ReportTipFailed("file over 80 MB", record);
            return;
        }

        var fingerprint = fingerprintOverride
            ?? $"{info.Length}:{info.LastWriteTimeUtc.Ticks}";
        var sameFile = string.Equals(lastHash, fingerprint, StringComparison.Ordinal)
            || string.Equals(session.LastUploadedTipCadHash, fingerprint, StringComparison.Ordinal);
        var sameRecord = string.IsNullOrWhiteSpace(record)
            || string.Equals(lastRecord, record, StringComparison.Ordinal)
            || string.Equals(session.LastUploadedTipCadRecordId, record, StringComparison.Ordinal);

        await EsiPlatformClient.TryRefreshAccessTokenAsync().ConfigureAwait(false);

        var esiProjectId = EsiPlatformClient.ResolveEsiProjectId(vaultId, sessionEsi);
        if (string.IsNullOrWhiteSpace(esiProjectId))
        {
            // Prefer vault display / folder name — never .3dm stem. Works unsaved.
            var linkTitle = !ConnectService.IsPlaceholderVaultTitle(session.VaultDisplayTitle)
                ? session.VaultDisplayTitle!.Trim()
                : (ConnectService.FolderNameForVault(session.ConnectedDocumentPath)
                   ?? docTitle);
            var link = await EsiPlatformClient.LinkVaultAsync(vaultId, linkTitle)
                .ConfigureAwait(false);
            esiProjectId = link?.EsiProjectId
                ?? EsiPlatformClient.ResolveEsiProjectId(vaultId, null);
        }

        if (string.IsNullOrWhiteSpace(esiProjectId))
        {
            WriteLine(
                "OOO: tip CAD skipped - vault not linked to Esi yet. "
                + "Connect (dc), then Seal again (Save not required).");
            SealChroniclePackage.ReportTipFailed("vault not linked (dc)", record);
            return;
        }

        session.EsiProjectId = esiProjectId;

        // Only skip when a prior attempt succeeded AND web still has the tip.
        if (sameFile && sameRecord)
        {
            try
            {
                var ready = await EsiPlatformClient
                    .GetTipCadReadinessAsync(esiProjectId!)
                    .ConfigureAwait(false);
                if (ready?.TipReady == true)
                {
                    WriteLine(
                        $"OOO: tip CAD already on web ({ready.TipFilename ?? filename}) "
                        + $"state={ready.TipStateId ?? "?"}.");
                    SealChroniclePackage.ReportTipOk(record);
                    return;
                }
            }
            catch
            {
                /* fall through to re-upload */
            }

            // Local dedupe lied or tip never landed - clear marks and upload.
            session.LastUploadedTipCadHash = null;
            session.LastUploadedTipCadSha256 = null;
            session.LastUploadedTipCadRecordId = null;
            WriteLine("OOO: tip CAD re-upload - web has no tip yet (local dedupe cleared).");
        }

        var cachedSha = session.LastUploadedTipCadSha256?.Trim();
        var hashOnlyCommit = sameFile
            && !sameRecord
            && !string.IsNullOrWhiteSpace(cachedSha)
            && cachedSha!.Length == 64;

        try
        {
            // Prefer Core-remapped server id so tip attaches to the Chronicle Seal row.
            if (!string.IsNullOrWhiteSpace(record) && !string.IsNullOrWhiteSpace(vaultId))
                record = IdRemapStore.ResolveRecord(vaultId, record);

            var result = hashOnlyCommit
                ? await EsiPlatformClient.CommitTipCadByHashAsync(
                        esiProjectId!,
                        cachedSha!,
                        info.Length,
                        filename,
                        record,
                        msg)
                    .ConfigureAwait(false)
                : await EsiPlatformClient.UploadTipCadFromFileAsync(
                        esiProjectId!,
                        sheetPath,
                        filename,
                        record,
                        msg)
                    .ConfigureAwait(false);

            // Mark success only after Chronicle commit returns OK with state_id.
            session.LastUploadedTipCadHash = fingerprint;
            session.LastUploadedTipCadSha256 = result.Sha256;
            session.LastUploadedTipCadRecordId = record;

            var host = EsiPlatformClient.AppUrl?.Trim() ?? "";
            WriteLine(
                $"OOO: tip CAD mirrored for Chronicle Download ({result.Filename}) "
                + $"state={result.StateId} project={result.ProjectId}"
                + (string.IsNullOrWhiteSpace(host) ? "" : $" host={host}")
                + (hashOnlyCommit ? " (hash-only)" : "")
                + (result.Reused ? " (reused)" : "")
                + ".");
            SealChroniclePackage.ReportTipOk(record);
            EsiTipCadOutbox.MarkSuccess(vaultId, sheetPath, record);
            if (deleteAfterUpload)
            {
                try { if (File.Exists(sheetPath)) File.Delete(sheetPath); } catch { /* ignore */ }
            }
            EsiPlatformClient.EmitFireAndForget("tip_cad.committed", new Dictionary<string, object>
            {
                ["vault_id"] = vaultId,
                ["record_id"] = record ?? "",
                ["filename"] = filename,
                ["reused"] = result.Reused,
            });
        }
        catch (Exception ex)
        {
            try
            {
                session.LastUploadedTipCadHash = null;
                session.LastUploadedTipCadSha256 = null;
                session.LastUploadedTipCadRecordId = null;
            }
            catch
            {
                /* ignore */
            }

            // Durable retry: keep path, coalesce by record id, flush on Idle / Retry sync.
            EsiTipCadOutbox.Enqueue(new EsiTipCadOutbox.Item
            {
                VaultId = vaultId,
                EsiProjectId = esiProjectId,
                RecordId = record,
                Label = msg,
                SheetPath = sheetPath,
                Filename = filename,
                DeleteAfter = deleteAfterUpload,
                Fingerprint = fingerprintOverride ?? fingerprint,
                Attempts = 0,
                LastError = ex.Message,
            });
            EsiTipCadOutbox.MarkFailure(vaultId, sheetPath, record, ex.Message);
            WriteLine(
                $"OOO: Chronicle file waiting - tip CAD will retry ({ex.Message}).");
            SealChroniclePackage.ReportTipFailed("queued for retry", record);
            EsiPlatformClient.EmitFireAndForget("tip_cad.failed", new Dictionary<string, object>
            {
                ["vault_id"] = vaultId,
                ["record_id"] = record ?? "",
                ["queued"] = true,
                ["error"] = ex.Message ?? "",
            });
        }
    }

    /// <summary>Flush durable tip CAD outbox (Connect / Idle / Retry sync).</summary>
    internal static void FlushOutboxFireAndForget(DocumentSession? session = null)
    {
        var vaultId = session?.ProjectId;
        if (string.IsNullOrWhiteSpace(vaultId))
            return;

        var due = EsiTipCadOutbox.PeekDue(vaultId!, 1);
        if (due.Count == 0) return;

        var item = due[0];
        if (!File.Exists(item.SheetPath))
        {
            EsiTipCadOutbox.MarkSuccess(item.VaultId, item.SheetPath, item.RecordId);
            return;
        }

        var sess = session ?? DocumentSession.ForDocument(RhinoDoc.ActiveDoc?.RuntimeSerialNumber ?? 0);
        if (string.IsNullOrWhiteSpace(sess.ProjectId))
            sess.ProjectId = item.VaultId;
        if (string.IsNullOrWhiteSpace(sess.EsiProjectId))
            sess.EsiProjectId = item.EsiProjectId;

        StartDiskUpload(
            sess,
            item.SheetPath,
            item.RecordId,
            item.Label,
            item.Filename,
            item.DeleteAfter,
            item.Fingerprint);
    }

    private static void StampVaultIdentity(RhinoDoc doc, DocumentSession session)
    {
        if (doc is null || string.IsNullOrWhiteSpace(session.ProjectId)) return;
        var endpoint = "";
        try
        {
            endpoint = OooRhinoPlugin.Instance?.Client?.BaseAddress?.ToString()?.TrimEnd('/') ?? "";
        }
        catch
        {
            /* ignore */
        }
        if (string.IsNullOrWhiteSpace(endpoint))
            endpoint = EsiPlatformClient.AppUrl?.TrimEnd('/') ?? "";
        OooDocumentIdentity.Stamp(
            doc,
            session.ProjectId!,
            endpoint,
            string.IsNullOrWhiteSpace(doc.Path) ? null : doc.Path);
    }

    private static bool FileHasVaultIdentity(string sheetPath, string vaultId)
    {
        try
        {
            using var f = File3dm.Read(sheetPath);
            if (f?.Strings is null) return false;
            var id = f.Strings.GetValue("OOO", "vault_id") ?? "";
            return string.Equals(id.Trim(), vaultId.Trim(), StringComparison.Ordinal);
        }
        catch
        {
            return false;
        }
    }

    private static string? TryExportStampedTip(RhinoDoc doc, string vaultId)
    {
        try
        {
            var tmp = Path.Combine(
                Path.GetTempPath(),
                "ooo-tip-cad",
                $"{vaultId}-{Guid.NewGuid():N}.3dm");
            Directory.CreateDirectory(Path.GetDirectoryName(tmp)!);
            var opts = new FileWriteOptions { SuppressDialogBoxes = true };
            if (!doc.Write3dmFile(tmp, opts) || !File.Exists(tmp))
                return null;
            return tmp;
        }
        catch
        {
            return null;
        }
    }

    private static void WriteLine(string message)
    {
        // LAW: tip CAD mirror is backend. Never spam the Rhino command line while designing.
        // Hard failures still fold into SealChroniclePackage ("Chronicle ready" / package failed).
        // Set OOO_DEBUG=1 to see these lines.
        RhinoApp.InvokeOnUiThread(new Action(() => OooLog.Debug(message)));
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
