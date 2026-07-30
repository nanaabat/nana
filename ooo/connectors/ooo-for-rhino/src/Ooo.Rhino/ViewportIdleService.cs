using System;
using System.Threading;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Coalesced Chronicle viewport PNG after journal flush.
/// Capture only on Idle when not mid-command; HTTP always off the UI thread.
/// Never call from EndCommand.
/// </summary>
internal static class ViewportIdleService
{
    private static int _idleHooked;
    private static readonly object Gate = new();
    private static PendingViewport? _pending;

    private sealed class PendingViewport
    {
        public uint DocSerial;
        public string VaultId = "";
        public string RecordId = "";
        public string? Label;
    }

    /// <summary>
    /// Queue tip (or remapped flush) viewport for the next modeling-idle tick.
    /// Rapid flushes overwrite so Extrude bursts become one PNG.
    /// </summary>
    public static void ScheduleAfterFlush(
        uint docSerial,
        string vaultId,
        string recordId,
        string? label)
    {
        if (!EsiPlatformClient.IsConfigured) return;
        if (string.IsNullOrWhiteSpace(vaultId) || string.IsNullOrWhiteSpace(recordId)) return;

        lock (Gate)
        {
            _pending = new PendingViewport
            {
                DocSerial = docSerial,
                VaultId = vaultId.Trim(),
                RecordId = recordId.Trim(),
                Label = label,
            };
        }

        RhinoApp.InvokeOnUiThread(new Action(() =>
        {
            if (Interlocked.CompareExchange(ref _idleHooked, 1, 0) == 0)
                RhinoApp.Idle += OnIdleCapture;
        }));
    }

    private static void OnIdleCapture(object? sender, EventArgs e)
    {
        PendingViewport? pending;
        lock (Gate)
        {
            pending = _pending;
        }

        if (pending is null)
        {
            RhinoApp.Idle -= OnIdleCapture;
            Interlocked.Exchange(ref _idleHooked, 0);
            return;
        }

        var session = DocumentSession.ForDocument(pending.DocSerial);
        if (session.CommandCaptureDepth > 0)
            return;

        lock (Gate)
        {
            pending = _pending;
            _pending = null;
        }

        RhinoApp.Idle -= OnIdleCapture;
        Interlocked.Exchange(ref _idleHooked, 0);

        if (pending is null) return;

        var activeDoc = RhinoDoc.FromRuntimeSerialNumber(pending.DocSerial)
            ?? RhinoDoc.ActiveDoc;
        if (activeDoc is null) return;

        var activeSession = DocumentSession.ForDocument(activeDoc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(activeSession.ProjectId)
            || !string.Equals(activeSession.ProjectId, pending.VaultId, StringComparison.Ordinal))
        {
            OooLog.Debug(
                "OOO: viewport still skipped - sheet not connected (OooConnect), then Seal again.");
            SealChroniclePackage.ReportStillFailed("sheet not connected", pending.RecordId);
            return;
        }

        // Modeling zero-lag: CaptureToBitmap on every Move/Extrude flush can stall the GPU /
        // whole machine. Only capture stills for Seals (or an armed Seal chronicle package).
        var isSeal = !string.IsNullOrWhiteSpace(
            SealStore.NameFor(pending.VaultId, pending.RecordId));
        if (!isSeal && !SealChroniclePackage.IsArmed)
        {
            OooLog.Debug(
                $"OOO: viewport still deferred until Seal ({BranchService.ShortRecordId(pending.RecordId)}).");
            return;
        }

        // Bitmap on Idle UI thread; UploadForRecord posts HTTP on Task.Run.
        ViewportCaptureService.UploadForRecord(
            activeDoc,
            activeSession,
            pending.RecordId,
            pending.Label);
    }
}
