using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using Eto.Drawing;
using DrawingRectangle = System.Drawing.Rectangle;
using Eto.Forms;
using Ooo.Client;
using Rhino;
using Rhino.UI;

namespace Ooo.Rhino;

/// <summary>
/// Small card beside the control Doud is pointing at.
/// Non-modal, so Rhino commands are not blocked. Sits off the target so the click still lands.
/// </summary>
internal static class HeyDoodOverlay
{
    private static Form? _form;
    private static UITimer? _hide;

    public static void Show(HeyDoodCoach.Lesson lesson)
    {
        RhinoApp.InvokeOnUiThread(new Action(() => ShowOnUi(lesson)));
    }

    public static void Hide()
    {
        RhinoApp.InvokeOnUiThread(new Action(CloseOnUi));
    }

    private static void CloseOnUi()
    {
        try { _hide?.Stop(); } catch { /* timer already dead */ }
        _hide = null;
        var form = _form;
        _form = null;
        if (form is not null)
        {
            try { form.Close(); } catch { /* already closed */ }
        }
        CloseMark();
        if (!_holdSuggest) CloseSuggest();
    }

    private static Form? _mark;
    private static UITimer? _markHide;

    /// <summary>
    /// HeyClicky highlight: the arrow or circle sits on the control, then leaves after 2 seconds.
    /// The lesson card can stay so the steps remain readable.
    /// </summary>
    private static void ShowMark(DrawingRectangle bounds, HeyDoodCoach.Lesson lesson, int targetX, int targetY)
    {
        CloseMark();
        const int size = 64;
        var x = Math.Max(bounds.Left, Math.Min(bounds.Right - size, targetX - size / 2));
        var y = Math.Max(bounds.Top, Math.Min(bounds.Bottom - size, targetY - size / 2));
        var kind = lesson.Draw?.Kind ?? "arrow";
        var drawable = new Drawable();
        drawable.Paint += (_, e) =>
        {
            var accent = Color.FromArgb(45, 212, 191);
            using var pen = new Pen(accent, 3);
            if (kind == "circle")
                e.Graphics.DrawEllipse(pen, 8, 8, 48, 48);
            else
            {
                e.Graphics.DrawLine(pen, 50, 32, 12, 32);
                e.Graphics.DrawLine(pen, 28, 14, 10, 32);
                e.Graphics.DrawLine(pen, 28, 50, 10, 32);
            }
        };
        var mark = new Form
        {
            Title = "Doud",
            WindowStyle = WindowStyle.None,
            ShowInTaskbar = false,
            Resizable = false,
            Topmost = true,
            Size = new Size(size, size),
            Location = new Point(x, y),
            Content = drawable,
            BackgroundColor = Color.FromArgb(20, 24, 28, 210),
        };
        _mark = mark;
        mark.Show();
        var timer = new UITimer { Interval = 2 };
        timer.Elapsed += (_, _) =>
        {
            timer.Stop();
            CloseMark();
        };
        _markHide = timer;
        timer.Start();
    }

    private static void CloseMark()
    {
        try { _markHide?.Stop(); } catch { /* timer already dead */ }
        _markHide = null;
        var mark = _mark;
        _mark = null;
        if (mark is null) return;
        try { mark.Close(); } catch { /* already closed */ }
    }

    private static readonly List<Form> _suggests = new();
    private static bool _holdSuggest;

    /// <summary>Drop a held suggestion stroke. The person's ink is separate.</summary>
    public static void DropSuggest()
    {
        _holdSuggest = false;
        RhinoApp.InvokeOnUiThread(new Action(CloseSuggest));
    }

    /// <summary>
    /// Both sketches, chrome only. Each user stroke and Doud's suggestion
    /// sit on the view in their own window, so the gaps stay clickable.
    /// Nothing is added to the file. Eraser never receives the teal stroke.
    /// </summary>
    private static void ShowSuggest(DrawingRectangle bounds, HeyDoodCoach.Lesson lesson)
    {
        CloseSuggest();
        if (bounds.Width < 40 || bounds.Height < 40) return;
        var yours = HeyDoodSketch.PeekStrokes();
        foreach (var stroke in yours)
        {
            AddSuggestForm(
                bounds,
                stroke.Points,
                Math.Max(1f, stroke.Width),
                Color.FromArgb(161, 161, 170),
                stroke.Tool == "pointer",
                "");
        }
        var doud = lesson.Suggest?.Stroke;
        if (doud is not null && doud.Count >= 2)
        {
            var norm = new List<PointF>(doud.Count);
            foreach (var p in doud) norm.Add(new PointF((float)p.Nx, (float)p.Ny));
            AddSuggestForm(bounds, norm, 3f, Color.FromArgb(45, 212, 191), false, lesson.Suggest?.Label ?? "");
        }
        if (_suggests.Count > 0) HeyDoodSketch.HideInk();
    }

    private static void AddSuggestForm(
        DrawingRectangle bounds,
        IReadOnlyList<PointF> norm,
        float width,
        Color color,
        bool ring,
        string label)
    {
        if (norm.Count < 2) return;
        float minX = float.MaxValue, minY = float.MaxValue, maxX = float.MinValue, maxY = float.MinValue;
        foreach (var p in norm)
        {
            var x = bounds.Left + bounds.Width * p.X;
            var y = bounds.Top + bounds.Height * p.Y;
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
        }
        var pad = 18f + width;
        minX = Math.Max(bounds.Left, minX - pad);
        minY = Math.Max(bounds.Top, minY - pad);
        maxX = Math.Min(bounds.Right, maxX + pad);
        maxY = Math.Min(bounds.Bottom, maxY + pad);
        var formW = Math.Max(48, (int)Math.Ceiling(maxX - minX));
        var formH = Math.Max(48, (int)Math.Ceiling(maxY - minY));
        var local = new List<PointF>(norm.Count);
        foreach (var p in norm)
        {
            local.Add(new PointF(
                bounds.Left + bounds.Width * p.X - minX,
                bounds.Top + bounds.Height * p.Y - minY));
        }
        var drawable = new Drawable();
        drawable.Paint += (_, e) =>
        {
            PaintStroke(e.Graphics, local, color, width, ring);
            if (label.Length > 0)
            {
                e.Graphics.DrawText(
                    new Font(SystemFont.Default, 10),
                    color,
                    local[0].X + 6,
                    Math.Max(2, local[0].Y - 16),
                    label);
            }
        };
        var form = new Form
        {
            Title = "Doud",
            WindowStyle = WindowStyle.None,
            ShowInTaskbar = false,
            Resizable = false,
            Topmost = true,
            Size = new Size(formW, formH),
            Location = new Point((int)minX, (int)minY),
            Content = drawable,
            BackgroundColor = Color.FromArgb(0, 0, 0, 1),
        };
        _suggests.Add(form);
        form.Show();
    }

    private static void PaintStroke(Graphics g, List<PointF> points, Color color, float width, bool ring)
    {
        if (points.Count < 2) return;
        using var pen = new Pen(color, width);
        for (var i = 1; i < points.Count; i++)
            g.DrawLine(pen, points[i - 1], points[i]);
        if (!ring) return;
        var end = points[points.Count - 1];
        g.DrawEllipse(pen, end.X - 6, end.Y - 6, 12, 12);
    }

    private static void CloseSuggest()
    {
        var forms = new List<Form>(_suggests);
        _suggests.Clear();
        foreach (var form in forms)
        {
            try { form.Close(); } catch { /* already closed */ }
        }
    }

    [DllImport("user32.dll")]
    static extern bool GetWindowRect(IntPtr hWnd, out DrawingRectangle lpRect);

    static DrawingRectangle MarkBounds()
    {
        try
        {
            var view = RhinoDoc.ActiveDoc?.Views.ActiveView;
            if (view is not null)
            {
                var handle = view.Handle;
                if (handle != IntPtr.Zero && GetWindowRect(handle, out var rect))
                {
                    var w = rect.Width;
                    var h = rect.Height;
                    if (w > 40 && h > 40)
                        return rect;
                }
            }
        }
        catch
        {
            /* fall through */
        }
        var main = RhinoEtoApp.MainWindow?.Bounds ?? new Rectangle(80, 80, 1200, 800);
        return new DrawingRectangle(main.X, main.Y, main.Width, main.Height);
    }

    private static void ShowOnUi(HeyDoodCoach.Lesson lesson)
    {
        CloseOnUi();
        var bounds = MarkBounds();
        var nx = lesson.Draw?.Nx ?? 0.5;
        var ny = lesson.Draw?.Ny ?? 0.92;
        const int cardW = 300;
        const int cardH = 156;
        var targetX = bounds.Left + (int)(bounds.Width * nx);
        var targetY = bounds.Top + (int)(bounds.Height * ny);
        var cardX = Math.Min(bounds.Right - cardW - 12, targetX + 36);
        var cardY = Math.Max(bounds.Top + 12, targetY - 28);
        if (cardX < bounds.Left + 8) cardX = bounds.Left + 8;

        var drawable = new Drawable();
        drawable.Paint += (_, e) => PaintCard(e.Graphics, lesson, cardW, cardH);
        var form = new Form
        {
            Title = "Doud",
            WindowStyle = WindowStyle.None,
            ShowInTaskbar = false,
            Resizable = false,
            Topmost = true,
            Size = new Size(cardW, cardH),
            Location = new Point(cardX, cardY),
            Content = drawable,
            BackgroundColor = Color.FromArgb(28, 28, 28),
        };
        _form = form;
        _holdSuggest = lesson.Job == "stuck" && lesson.Suggest is not null && lesson.Suggest.Stroke.Count >= 2;
        if (_holdSuggest) HeyDoodIdea.Hold();
        form.Show();
        ShowMark(bounds, lesson, targetX, targetY);
        ShowSuggest(bounds, lesson);
        var timer = new UITimer { Interval = 8 };
        timer.Elapsed += (_, _) =>
        {
            timer.Stop();
            CloseOnUi();
        };
        _hide = timer;
        timer.Start();
    }

    private static void PaintCard(Graphics g, HeyDoodCoach.Lesson lesson, int width, int height)
    {
        var ink = Color.FromArgb(244, 244, 245);
        var accent = Color.FromArgb(45, 212, 191);
        var font = new Font(SystemFont.Default, 11);
        var title = new Font(SystemFont.Bold, 12);
        g.FillRectangle(Color.FromArgb(28, 28, 28), 0, 0, width, height);
        var pen = new Pen(accent, 3);
        if (lesson.Draw?.Kind == "circle")
            g.DrawEllipse(pen, 14, 16, 26, 26);
        else
        {
            g.DrawLine(pen, 40, 30, 14, 30);
            g.DrawLine(pen, 24, 18, 12, 30);
            g.DrawLine(pen, 24, 42, 12, 30);
        }
        pen.Dispose();
        g.DrawText(title, accent, 52, 16, lesson.Draw?.Label ?? "Doud");
        var y = 48f;
        foreach (var step in lesson.Steps)
        {
            g.DrawText(font, ink, 16, y, step);
            y += 28;
            if (y > height - 20) break;
        }
        if (!string.IsNullOrWhiteSpace(lesson.Next) && y <= height - 20)
        {
            var nextInk = Color.FromArgb(196, 196, 200);
            var next = lesson.Next.Length > 72 ? lesson.Next.Substring(0, 72) : lesson.Next;
            g.DrawText(font, nextInk, 16, y, "Next: " + next);
        }
    }
}
