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
        string? label)
    {
        if (!EsiPlatformClient.IsConfigured) return;
        if (string.IsNullOrWhiteSpace(recordId)) return;
        if (session.SuppressCapture) return;

        var esiProjectId = EsiPlatformClient.ResolveEsiProjectId(session.ProjectId, session.EsiProjectId);
        if (string.IsNullOrWhiteSpace(esiProjectId))
        {
            RhinoApp.WriteLine("OOO: Esi viewport skipped — vault not linked (run OooConnect after Echo Setup v1.5.3+)");
            return;
        }

        var png = CaptureActiveViewportPng(doc);
        if (png == null || png.Length == 0)
        {
            RhinoApp.WriteLine("OOO: Esi viewport skipped — could not capture Rhino view");
            return;
        }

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
