using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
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
            using var bitmap = view.CaptureToBitmap(new Size(width, height));
            if (bitmap == null) return null;
            using var ms = new MemoryStream();
            bitmap.Save(ms, ImageFormat.Png);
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
        string? label)
    {
        if (!EsiPlatformClient.IsConfigured) return;
        var esiProjectId = EsiPlatformClient.ResolveEsiProjectId(session.ProjectId, session.EsiProjectId);
        if (string.IsNullOrWhiteSpace(esiProjectId)) return;
        if (string.IsNullOrWhiteSpace(recordId)) return;
        if (session.SuppressCapture) return;

        var png = CaptureActiveViewportPng(doc);
        if (png == null || png.Length == 0) return;

        EsiPlatformClient.UploadViewportFireAndForget(
            esiProjectId,
            recordId,
            png,
            label);
    }
}
