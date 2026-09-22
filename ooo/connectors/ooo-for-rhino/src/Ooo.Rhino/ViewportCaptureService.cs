using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;
using Rhino.Display;
using Rhino.Geometry;

namespace Ooo.Rhino;

/// <summary>
/// Cleaned witness still for moment Chronicle (Procreate-timelapse feel).
/// Offscreen only: never ZoomExtents, SetDisplayMode, or rewrite ActiveView.
/// HTTP always off the UI thread. Never call from EndCommand.
/// </summary>
public static class ViewportCaptureService
{
    private const int DefaultWidth = 1280;
    private const int DefaultHeight = 720;

    /// <summary>
    /// Idle still of an already-open view. Prefers Perspective if one exists.
    /// Does not create, rotate, or shade-flip the working canvas.
    /// </summary>
    public static byte[]? CaptureActiveViewportPng(RhinoDoc doc, int width = DefaultWidth, int height = DefaultHeight)
    {
        if (doc == null) return null;
        var view = ResolveStoryView(doc);
        if (view == null) return null;

        var size = new Size(
            width > 0 ? width : DefaultWidth,
            height > 0 ? height : DefaultHeight);

        try
        {
            using var bitmap = CaptureCleanedStill(view, size);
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

    /// <summary>
    /// Pick an existing view to clone for the still. Perspective wins when already open.
    /// Never opens a new viewport.
    /// </summary>
    internal static RhinoView? ResolveStoryView(RhinoDoc doc)
    {
        var views = doc.Views;
        var active = views?.ActiveView;
        if (views == null) return active;

        RhinoView? otherPerspective = null;
        foreach (RhinoView? candidate in views)
        {
            if (candidate?.MainViewport == null) continue;
            if (!candidate.MainViewport.IsPerspectiveProjection) continue;
            if (ReferenceEquals(candidate, active)) return active;
            otherPerspective ??= candidate;
        }

        return otherPerspective ?? active;
    }

    /// <summary>
    /// Bitmap of <paramref name="view"/> with capture chrome off. Does not mutate the view.
    /// Never ZoomExtents / SetDisplayMode / rewrite ActiveView. Never ViewArea Extents.
    /// </summary>
    internal static Bitmap? CaptureCleanedStill(RhinoView view, Size size)
    {
        try
        {
            var capture = new ViewCapture
            {
                Width = size.Width,
                Height = size.Height,
                TransparentBackground = false,
                DrawGrid = false,
                DrawAxes = false,
                DrawGridAxes = false,
                ScaleScreenItems = false,
            };
            var cleaned = capture.CaptureToBitmap(view);
            if (cleaned != null) return cleaned;
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO: ViewCapture cleaned still failed - {ex.Message}");
        }

        try
        {
            using var settings = new ViewCaptureSettings(view, size, 72);
            settings.RasterMode = true;
            settings.DrawGrid = false;
            settings.DrawAxis = false;
            var raster = ViewCapture.CaptureToBitmap(settings);
            if (raster != null) return raster;
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO: ViewCaptureSettings raster still failed - {ex.Message}");
        }

        try
        {
            return view.CaptureToBitmap(size, false, false, false);
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO: CaptureToBitmap chrome-off failed - {ex.Message}");
        }

        try
        {
            return view.CaptureToBitmap(size);
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO: CaptureToBitmap fallback failed - {ex.Message}");
            return null;
        }
    }

    /// <summary>
    /// Onshape / Fusion chapter card: iso + fit + Shaded on a cloned viewport only.
    /// Never ZoomExtents / SetDisplayMode / rewrite ActiveView. Never Land.
    /// </summary>
    public static byte[]? CaptureStudioSealPng(RhinoDoc doc, int width = DefaultWidth, int height = DefaultHeight)
    {
        if (doc == null) return null;
        var view = ResolveStoryView(doc);
        var source = view?.MainViewport;
        if (source == null || view == null) return null;

        var w = width > 0 ? width : DefaultWidth;
        var h = height > 0 ? height : DefaultHeight;

        try
        {
            using var clone = new RhinoViewport(source);
            ApplyStudioProjection(clone, doc);
            using var studio = DisplayPipeline.DrawToBitmap(clone, w, h);
            if (studio != null)
            {
                using var ms = new System.IO.MemoryStream();
                studio.Save(ms, System.Drawing.Imaging.ImageFormat.Png);
                return ms.ToArray();
            }
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO: Seal studio still failed - {ex.Message}");
        }

        return CaptureActiveViewportPng(doc, w, h);
    }

    /// <summary>
    /// Iso + fit + Shaded on <paramref name="vp"/> only. vp must be a clone.
    /// </summary>
    internal static void ApplyStudioProjection(RhinoViewport vp, RhinoDoc doc)
    {
        vp.ConstructionGridVisible = false;
        vp.ConstructionAxesVisible = false;
        vp.WorldAxesVisible = false;
        vp.ChangeToParallelProjection(true);

        var shaded = DisplayModeDescription.FindByName("Shaded");
        if (shaded == null)
        {
            foreach (var mode in DisplayModeDescription.GetDisplayModes() ?? Array.Empty<DisplayModeDescription>())
            {
                if (string.Equals(mode.EnglishName, "Shaded", StringComparison.OrdinalIgnoreCase))
                {
                    shaded = mode;
                    break;
                }
            }
        }
        if (shaded != null)
            vp.DisplayMode = shaded;

        var bbox = doc.Objects.BoundingBox;
        if (!bbox.IsValid || bbox.Diagonal.Length < 1e-9) return;

        var center = bbox.Center;
        var dir = new Vector3d(-1, -1.15, 0.85);
        dir.Unitize();
        vp.SetCameraLocations(center, center + dir * (bbox.Diagonal.Length * 1.6));
        vp.ZoomBoundingBox(bbox);
    }

    /// <summary>
    /// Attach one idle PNG to flushed moments (witness) or Seal tips (studio).
    /// HTTP stays off the UI thread. Never call from EndCommand.
    /// </summary>
    public static void UploadPngForRecords(
        DocumentSession session,
        IReadOnlyList<(string RecordId, string? Label)> records,
        byte[] png,
        string? role = null,
        IReadOnlyList<EsiPlatformClient.DisplayMeshPiece>? meshPieces = null)
    {
        if (!EsiPlatformClient.IsConfigured || OooRhinoPlugin.Instance.LocalDevOverrideActive)
        {
            var reason = OooRhinoPlugin.Instance.LocalDevOverrideActive
                ? "local Core override active"
                : "Esi not configured";
            foreach (var rec in records)
                SealChroniclePackage.ReportStillFailed(reason, rec.RecordId);
            return;
        }
        if (png == null || png.Length == 0)
        {
            foreach (var rec in records)
                SealChroniclePackage.ReportStillFailed("empty viewport png", rec.RecordId);
            return;
        }
        if (session.SuppressCapture)
        {
            foreach (var rec in records)
                SealChroniclePackage.ReportStillFailed("capture suppressed", rec.RecordId);
            return;
        }

        var vaultId = session.ProjectId ?? "";
        var recs = records
            .Where(r => !string.IsNullOrWhiteSpace(r.RecordId))
            .Select(r => (
                RecordId: string.IsNullOrWhiteSpace(vaultId)
                    ? r.RecordId.Trim()
                    : IdRemapStore.ResolveRecord(vaultId, r.RecordId.Trim()),
                r.Label))
            .GroupBy(r => r.RecordId, StringComparer.Ordinal)
            .Select(g => g.Last())
            .ToList();
        if (recs.Count == 0) return;

        var pngCopy = png;
        var piecesCopy = meshPieces;
        var titleHint = EsiVaultLinkEnsure.ResolveLinkTitle(session, null);
        _ = Task.Run(async () =>
        {
            // Tip CAD already LinkVaults; stills must too or new vaults never get Chronicle faces.
            var esiProjectId = await EsiVaultLinkEnsure
                .EnsureEsiProjectIdAsync(vaultId, titleHint, session)
                .ConfigureAwait(false);
            if (string.IsNullOrWhiteSpace(esiProjectId))
            {
                OooLog.Debug(
                    "OOO: Esi viewport skipped - vault not linked"
                    + (string.IsNullOrWhiteSpace(EsiPlatformClient.LastLinkFailure)
                        ? "."
                        : $" ({EsiPlatformClient.LastLinkFailure})."));
                foreach (var rec in recs)
                    SealChroniclePackage.ReportStillFailed(
                        EsiPlatformClient.LastLinkFailure ?? "vault not linked",
                        rec.RecordId);
                return;
            }

            if (piecesCopy != null && piecesCopy.Count > 0)
            {
                try
                {
                    await EsiPlatformClient.StageDisplayMeshesAsync(esiProjectId, piecesCopy).ConfigureAwait(false);
                }
                catch (Exception ex)
                {
                    OooLog.Debug($"OOO: display mesh stage skipped - {ex.Message}");
                }
            }
            foreach (var rec in recs)
            {
                try
                {
                    for (var attempt = 0; ; attempt++)
                    {
                        try
                        {
                            await EsiPlatformClient.UploadViewportAsync(
                                    esiProjectId, rec.RecordId.Trim(), pngCopy, rec.Label, default, role, null, piecesCopy)
                                .ConfigureAwait(false);
                            break;
                        }
                        catch when (attempt < 2)
                        {
                            await Task.Delay(1000 * (attempt + 1)).ConfigureAwait(false);
                        }
                    }
                    OooLog.Debug($"OOO: viewport still mirrored for Chronicle ({rec.RecordId}).");
                    SealChroniclePackage.ReportStillOk(rec.RecordId);
                }
                catch (Exception ex)
                {
                    OooLog.Debug($"OOO: viewport still failed - {ex.Message}");
                    SealChroniclePackage.ReportStillFailed(ex.Message, rec.RecordId);
                }
            }
        });
    }

    public static void UploadForRecord(
        RhinoDoc doc,
        DocumentSession session,
        string recordId,
        string? label)
    {
        if (!EsiPlatformClient.IsConfigured || OooRhinoPlugin.Instance.LocalDevOverrideActive)
        {
            var reason = OooRhinoPlugin.Instance.LocalDevOverrideActive
                ? "local Core override active"
                : "Esi not configured";
            SealChroniclePackage.ReportStillFailed(reason, recordId);
            return;
        }
        if (string.IsNullOrWhiteSpace(recordId)) return;
        if (session.SuppressCapture)
        {
            SealChroniclePackage.ReportStillFailed("capture suppressed", recordId);
            return;
        }

        var png = CaptureActiveViewportPng(doc);
        IReadOnlyList<EsiPlatformClient.DisplayMeshPiece>? pieces = null;
        try
        {
            pieces = SealDisplayMesh.CapturePieces(doc);
        }
        catch (Exception ex)
        {
            OooLog.Debug($"OOO: display mesh skipped - {ex.Message}");
        }
        if (png == null || png.Length == 0)
        {
            OooLog.Debug(
                "OOO: viewport still skipped - no open viewport to clone (open Perspective if you can).");
            SealChroniclePackage.ReportStillFailed("no active view bitmap", recordId);
            return;
        }

        UploadPngForRecords(session, new[] { (recordId, label) }, png, null, pieces);
    }
}

