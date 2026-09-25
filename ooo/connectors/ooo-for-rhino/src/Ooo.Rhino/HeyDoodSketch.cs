using System;
using System.Collections.Generic;
using Eto.Drawing;
using Eto.Forms;
using Rhino;
using Rhino.UI;

namespace Ooo.Rhino;

/// <summary>
/// One HeyClicky stroke. Click the dude-mouse badge, drag once over the window,
/// and that circle is context for the next look. The ink is chrome. It never
/// enters the Rhino document. Mouse-up removes the glass so modeling continues.
/// </summary>
internal static class HeyDoodSketch
{
    private static Form? _glass;
    private static readonly List<PointF> _points = new();
    private static string _note = "";

    public static void BeginOneStroke()
    {
        RhinoApp.InvokeOnUiThread(new Action(ShowGlass));
    }

    public static void Clear()
    {
        _note = "";
        _points.Clear();
        RhinoApp.InvokeOnUiThread(new Action(CloseGlass));
    }

    /// <summary>Note for the next vision call, then forget the stroke.</summary>
    public static string TakeNote()
    {
        var note = _note;
        _note = "";
        return note;
    }

    private static void ShowGlass()
    {
        CloseGlass();
        var bounds = RhinoEtoApp.MainWindow?.Bounds ?? new Rectangle(80, 80, 1200, 800);
        var drawable = new Drawable { Size = new Size(bounds.Width, bounds.Height) };
        drawable.MouseDown += (_, e) =>
        {
            _points.Clear();
            _points.Add(e.Location);
            drawable.Invalidate();
        };
        drawable.MouseMove += (_, e) =>
        {
            if (e.Buttons != MouseButtons.Primary || _points.Count == 0) return;
            _points.Add(e.Location);
            drawable.Invalidate();
        };
        drawable.MouseUp += (_, e) =>
        {
            if (_points.Count > 0) _points.Add(e.Location);
            Remember(bounds);
            CloseGlass();
        };
        drawable.Paint += (_, e) =>
        {
            if (_points.Count < 2) return;
            using var pen = new Pen(Color.FromArgb(45, 212, 191), 3);
            for (var i = 1; i < _points.Count; i++)
                e.Graphics.DrawLine(pen, _points[i - 1], _points[i]);
        };
        var glass = new Form
        {
            Title = "Doud",
            WindowStyle = WindowStyle.None,
            ShowInTaskbar = false,
            Resizable = false,
            Topmost = true,
            Size = new Size(bounds.Width, bounds.Height),
            Location = new Point(bounds.Left, bounds.Top),
            Content = drawable,
            BackgroundColor = Color.FromArgb(0, 0, 0, 36),
            Opacity = 0.92,
        };
        _glass = glass;
        glass.Show();
    }

    private static void Remember(Rectangle bounds)
    {
        if (_points.Count == 0 || bounds.Width < 1 || bounds.Height < 1)
        {
            _note = "";
            return;
        }
        float minX = _points[0].X, maxX = minX, minY = _points[0].Y, maxY = minY;
        foreach (var p in _points)
        {
            if (p.X < minX) minX = p.X;
            if (p.X > maxX) maxX = p.X;
            if (p.Y < minY) minY = p.Y;
            if (p.Y > maxY) maxY = p.Y;
        }
        if (maxX - minX < 8f && maxY - minY < 8f)
        {
            _note = "";
            return;
        }
        var nx = Clamp01(((minX + maxX) / 2f) / bounds.Width);
        var ny = Clamp01(((minY + maxY) / 2f) / bounds.Height);
        _note = FormattableString.Invariant($"The user circled the screen near x {nx:0.00}, y {ny:0.00}.");
        _points.Clear();
    }

    private static void CloseGlass()
    {
        var glass = _glass;
        _glass = null;
        _points.Clear();
        if (glass is null) return;
        try { glass.Close(); } catch { /* already closed */ }
    }

    private static float Clamp01(float value)
    {
        if (value < 0f) return 0f;
        if (value > 1f) return 1f;
        return value;
    }
}
