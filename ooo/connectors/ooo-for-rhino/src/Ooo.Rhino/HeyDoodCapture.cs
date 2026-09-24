using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// One JPEG of the active Rhino view, taken only when Hey Dood is asked.
/// Not stored. Modeling commands never call this.
/// </summary>
internal static class HeyDoodCapture
{
    public static byte[]? TryJpeg(RhinoDoc? doc)
    {
        try
        {
            var view = doc?.Views.ActiveView;
            if (view is null) return null;
            using var bitmap = view.CaptureToBitmap(new Size(960, 540));
            if (bitmap is null) return null;
            using var stream = new MemoryStream();
            bitmap.Save(stream, ImageFormat.Jpeg);
            var bytes = stream.ToArray();
            if (bytes.Length < 32 || bytes.Length > 1_200_000) return null;
            return bytes;
        }
        catch
        {
            return null;
        }
    }
}
