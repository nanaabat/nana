using System;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>Lightweight viewport PNG for Esi time machine spindle.</summary>
public static class ViewportCaptureService
{
    private const int DefaultWidth = 640;
    private const int DefaultHeight = 360;

    public static byte[]? CaptureActiveViewportPng(RhinoDoc doc, int width = DefaultWidth, int height = DefaultHeight)
    {
        if (doc == null) return null;
        var view = doc.Views?.ActiveView;
        if (view == null) return null;

        try
        {
            using var bitmap = view.CaptureToBitmap(new System.Drawing.Size(width, height));
            if (bitmap == null) return null;
            using var ms = new System.IO.MemoryStream();
            bitmap.Save(ms, System.Drawing.Imaging.ImageFormat.Png);
            return ms.ToArray();
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO: viewport capture skipped — {ex.Message}");
            return null;
        }
    }

    public static void UploadForRecord(
        RhinoDoc doc,
        DocumentSession session,
        string recordId,
        string? label,
        bool retryOnIdleIfCaptureFails = true)
    {
        if (!EsiPlatformClient.IsConfigured)
        {
            RhinoApp.WriteLine("OOO: Esi viewport skipped — Echo not configured (~/.esi/config.json)");
            return;
        }

        if (string.IsNullOrWhiteSpace(recordId)) return;
        if (session.SuppressCapture) return;

        var esiProjectId = EsiPlatformClient.ResolveEsiProjectId(session.ProjectId, session.EsiProjectId);
        if (string.IsNullOrWhiteSpace(esiProjectId))
        {
            RhinoApp.WriteLine("OOO: Esi viewport skipped — vault not linked (run OooConnect)");
            return;
        }

        var png = CaptureActiveViewportPng(doc);
        if (png == null || png.Length == 0)
        {
            if (retryOnIdleIfCaptureFails)
                ScheduleIdleRetry(doc, session, recordId, label);
            else
                RhinoApp.WriteLine("OOO: Esi viewport skipped — could not capture Rhino view");
            return;
        }

        StartUpload(esiProjectId, recordId, png, label);
    }

    private static void ScheduleIdleRetry(
        RhinoDoc doc,
        DocumentSession session,
        string recordId,
        string? label)
    {
        var serial = doc.RuntimeSerialNumber;
        var projectId = session.ProjectId;

        void OnIdle(object? sender, EventArgs e)
        {
            RhinoApp.Idle -= OnIdle;

            var activeDoc = RhinoDoc.FromRuntimeSerialNumber(serial);
            if (activeDoc is null) return;

            var activeSession = DocumentSession.ForDocument(serial);
            if (string.IsNullOrEmpty(activeSession.ProjectId)
                || !string.Equals(activeSession.ProjectId, projectId, StringComparison.Ordinal))
                return;

            UploadForRecord(activeDoc, activeSession, recordId, label, retryOnIdleIfCaptureFails: false);
        }

        RhinoApp.Idle += OnIdle;
    }

    private static void StartUpload(string esiProjectId, string recordId, byte[] png, string? label)
    {
        var capturedRecordId = recordId;
        var capturedLabel = label;
        _ = Task.Run(async () =>
        {
            try
            {
                await EsiPlatformClient.UploadViewportAsync(esiProjectId, capturedRecordId, png, capturedLabel)
                    .ConfigureAwait(false);
                RhinoApp.InvokeOnUiThread(new Action(() =>
                    RhinoApp.WriteLine($"OOO: Esi viewport synced ({capturedRecordId})")));
            }
            catch (Exception ex)
            {
                RhinoApp.InvokeOnUiThread(new Action(() =>
                    RhinoApp.WriteLine($"OOO: Esi viewport failed — {ex.Message}")));
            }
        });
    }
}
