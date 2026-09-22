using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Cleaned witness still after journal flush (moment Chronicle / Procreate-timelapse feel).
/// Capture only on Idle when not mid-command; HTTP always off the UI thread.
/// Never call from EndCommand. Never mutates the working viewport.
/// </summary>
internal static class ViewportIdleService
{
    private static int _idleHooked;
    private static readonly object Gate = new();
    private static readonly List<PendingViewport> Queue = new();

    internal enum ViewportStillKind
    {
        Witness,
        Studio,
    }

    private sealed class PendingViewport
    {
        public uint DocSerial;
        public string VaultId = "";
        public string RecordId = "";
        public string? Label;
        public ViewportStillKind Kind = ViewportStillKind.Witness;
    }

    /// <summary>
    /// Queue flushed moment ids for the next modeling-idle tick.
    /// One bitmap; the same PNG attaches to every queued moment so Chronicle rows get stills.
    /// </summary>
    public static void ScheduleAfterFlush(
        uint docSerial,
        string vaultId,
        string recordId,
        string? label,
        ViewportStillKind kind = ViewportStillKind.Witness)
    {
        if (string.IsNullOrWhiteSpace(vaultId) || string.IsNullOrWhiteSpace(recordId))
        {
            SealChroniclePackage.ReportStillFailed("missing vault or record id", recordId);
            return;
        }

        if (!EsiPlatformClient.IsConfigured)
        {
            SealChroniclePackage.ReportStillFailed("Esi not configured", recordId);
            return;
        }

        lock (Gate)
        {
            var id = recordId.Trim();
            Queue.RemoveAll(p =>
                string.Equals(p.RecordId, id, StringComparison.Ordinal) && p.Kind == kind);
            Queue.Add(new PendingViewport
            {
                DocSerial = docSerial,
                VaultId = vaultId.Trim(),
                RecordId = id,
                Label = label,
                Kind = kind,
            });
        }

        RhinoApp.InvokeOnUiThread(new Action(() =>
        {
            if (Interlocked.CompareExchange(ref _idleHooked, 1, 0) == 0)
                RhinoApp.Idle += OnIdleCapture;
        }));
    }

    private static void OnIdleCapture(object? sender, EventArgs e)
    {
        List<PendingViewport> batch;
        lock (Gate)
        {
            if (Queue.Count == 0)
            {
                RhinoApp.Idle -= OnIdleCapture;
                Interlocked.Exchange(ref _idleHooked, 0);
                return;
            }

            var probe = Queue[Queue.Count - 1];
            var session = DocumentSession.ForDocument(probe.DocSerial);
            if (session.CommandCaptureDepth > 0)
                return;

            batch = new List<PendingViewport>(Queue);
            Queue.Clear();
        }

        RhinoApp.Idle -= OnIdleCapture;
        Interlocked.Exchange(ref _idleHooked, 0);

        if (batch.Count == 0) return;

        var last = batch[batch.Count - 1];
        var activeDoc = RhinoDoc.FromRuntimeSerialNumber(last.DocSerial)
            ?? RhinoDoc.ActiveDoc;
        if (activeDoc is null)
        {
            OooLog.Debug("OOO: viewport still skipped - document closed before Idle capture.");
            foreach (var pending in batch)
                SealChroniclePackage.ReportStillFailed("document closed before still capture", pending.RecordId);
            return;
        }

        var activeSession = DocumentSession.ForDocument(activeDoc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(activeSession.ProjectId)
            || !string.Equals(activeSession.ProjectId, last.VaultId, StringComparison.Ordinal))
        {
            OooLog.Debug(
                "OOO: viewport still skipped - sheet not connected (dc), then Seal again.");
            foreach (var pending in batch)
                SealChroniclePackage.ReportStillFailed("sheet not connected", pending.RecordId);
            return;
        }

        // Prefer Core-remapped server ids so Seal studio / tip attach match Chronicle rows.
        foreach (var pending in batch)
        {
            pending.RecordId = IdRemapStore.ResolveRecord(pending.VaultId, pending.RecordId);
        }

        CaptureAndUpload(
            activeDoc,
            activeSession,
            batch.Where(p => p.Kind == ViewportStillKind.Studio).ToList(),
            ViewportStillKind.Studio);
        CaptureAndUpload(
            activeDoc,
            activeSession,
            batch.Where(p => p.Kind != ViewportStillKind.Studio).ToList(),
            ViewportStillKind.Witness);
    }

    private static void CaptureAndUpload(
        RhinoDoc activeDoc,
        DocumentSession activeSession,
        List<PendingViewport> recs,
        ViewportStillKind kind)
    {
        if (recs.Count == 0) return;

        var png = kind == ViewportStillKind.Studio
            ? ViewportCaptureService.CaptureStudioSealPng(activeDoc)
            : ViewportCaptureService.CaptureActiveViewportPng(activeDoc);
        if (png == null || png.Length == 0)
        {
            OooLog.Debug(
                kind == ViewportStillKind.Studio
                    ? "OOO: Seal studio still skipped - no clone bitmap."
                    : "OOO: viewport still skipped - no active view bitmap (open a perspective viewport).");
            foreach (var pending in recs)
                SealChroniclePackage.ReportStillFailed("no active view bitmap", pending.RecordId);
            return;
        }

        IReadOnlyList<EsiPlatformClient.DisplayMeshPiece>? pieces = null;
        try
        {
            pieces = SealDisplayMesh.CapturePieces(activeDoc);
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO: display mesh skipped - {ex.Message}");
        }

        ViewportCaptureService.UploadPngForRecords(
            activeSession,
            recs.Select(p => (p.RecordId, p.Label)).ToList(),
            png,
            kind == ViewportStillKind.Studio ? "studio" : "witness",
            pieces);
    }
}
