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
            OooLog.Debug($"OOO: viewport capture skipped - {ex.Message}");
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
            OooLog.Debug("OOO: Esi viewport skipped - vault not linked.");
            SealChroniclePackage.ReportStillFailed("vault not linked", recordId);
            return;
        }

        var png = CaptureActiveViewportPng(doc);
        if (png == null || png.Length == 0)
        {
            var skip =
                "OOO: viewport still skipped - no active view bitmap (open a perspective viewport).";
            if (SealChroniclePackage.IsArmed)
                OooLog.Debug(skip);
            else
                RhinoApp.WriteLine(skip);
            SealChroniclePackage.ReportStillFailed("no active view bitmap", recordId);
            return;
        }

        var capturedRecordId = recordId;
        var capturedLabel = label;
        var pngCopy = png;
        _ = Task.Run(async () =>
        {
            try
            {
                await EsiPlatformClient.UploadViewportAsync(esiProjectId, capturedRecordId, pngCopy, capturedLabel)
                    .ConfigureAwait(false);
                var okLine = $"OOO: viewport still mirrored for Chronicle ({capturedRecordId}).";
                RhinoApp.InvokeOnUiThread(new Action(() =>
                {
                    if (SealChroniclePackage.IsArmed)
                        OooLog.Debug(okLine);
                    else
                        RhinoApp.WriteLine(okLine);
                }));
                SealChroniclePackage.ReportStillOk(capturedRecordId);
            }
            catch (Exception ex)
            {
                var failLine = $"OOO: viewport still failed - {ex.Message}";
                RhinoApp.InvokeOnUiThread(new Action(() =>
                {
                    if (SealChroniclePackage.IsArmed)
                        OooLog.Debug(failLine);
                    else
                        RhinoApp.WriteLine(failLine);
                }));
                SealChroniclePackage.ReportStillFailed(ex.Message, capturedRecordId);
            }
        });
    }
}
