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
    static byte[]? _pending;
    static long _pendingTicks;

    /// <summary>JPEG taken while Whisper is still decoding. Not stored on disk.</summary>
    public static void Stash(byte[]? jpeg)
    {
        _pending = jpeg;
        _pendingTicks = DateTime.UtcNow.Ticks;
    }

    public static byte[]? TakePending()
    {
        var jpeg = _pending;
        _pending = null;
        if (jpeg is null) return null;
        var age = new TimeSpan(DateTime.UtcNow.Ticks - _pendingTicks);
        if (age > TimeSpan.FromSeconds(8)) return null;
        return jpeg;
    }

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
