using System;
using System.Collections.Generic;
using System.Linq;
using Eto.Drawing;
using Eto.Forms;
using Ooo.Client;
using Rhino;
using Rhino.UI;

namespace Ooo.Rhino;

/// <summary>
/// Chrome sketch, the HeyClicky kind: screen-space ink on the glass, not a painting
/// document and not part of the Rhino file. The tool strip is the small Procreate
/// set that makes a mark feel intentional: pen, pointer, eraser, undo, and size.
/// Pen strokes get a light streamline before they are classed and drawn.
/// Mouse-up drops the blocking glass so modeling continues. A linger copy remains.
/// </summary>
internal static class HeyDoodSketch
{
    private enum Tool { Pen, Pointer, Eraser }

    private sealed class Stroke
    {
        public List<PointF> Points = new();
        public float Width;
        public string Tool = "pen";
    }

    public readonly struct InkStroke
    {
        public IReadOnlyList<PointF> Points { get; init; }
        public float Width { get; init; }
        public string Tool { get; init; }
    }

    private static Form? _tools;
    private static Drawable? _toolPad;
    private static Form? _glass;
    private static readonly List<Form> _inkForms = new();
    private static UITimer? _inkHide;
    private static readonly List<PointF> _points = new();
    private static readonly List<Stroke> _strokes = new();
    private static readonly List<List<Stroke>> _undo = new();
    private static string _note = "";
    private static string _class = "";
    private static Tool _tool = Tool.Pen;
    private static float _width = 4f;

    private static readonly Color Chrome = Color.FromArgb(28, 28, 28);
    private static readonly Color Ink = Color.FromArgb(244, 244, 245);
    private static readonly Color Muted = Color.FromArgb(161, 161, 170);
    private static readonly Color UserInk = Color.FromArgb(161, 161, 170);
    private static readonly Color Teal = Color.FromArgb(45, 212, 191);
    private static readonly Color OnTeal = Color.FromArgb(28, 28, 28);

    public static void ShowSession()
    {
        RhinoApp.InvokeOnUiThread(new Action(ShowTools));
    }

    public static void HideSession()
    {
        _tool = Tool.Pen;
        _width = 4f;
        Clear();
        RhinoApp.InvokeOnUiThread(new Action(CloseTools));
    }

    public static void BeginOneStroke()
    {
        RhinoApp.InvokeOnUiThread(new Action(ShowGlass));
    }

    public static void Clear()
    {
        _note = "";
        _class = "";
        _points.Clear();
        _strokes.Clear();
        _undo.Clear();
        RhinoApp.InvokeOnUiThread(new Action(() =>
        {
            CloseGlass();
            CloseInk();
            _toolPad?.Invalidate();
        }));
    }

    /// <summary>Normalized strokes still on screen. Empty after the turn ends.</summary>
    public static IReadOnlyList<InkStroke> PeekStrokes()
    {
        var list = new List<InkStroke>(_strokes.Count);
        foreach (var stroke in _strokes)
        {
            list.Add(new InkStroke
            {
                Points = stroke.Points.Select(p => new PointF(p.X, p.Y)).ToList(),
                Width = stroke.Width,
                Tool = stroke.Tool,
            });
        }
        return list;
    }

    /// <summary>Last user stroke, normalized (x = nx, y = ny).</summary>
    public static IReadOnlyList<PointF> PeekInk()
    {
        if (_strokes.Count == 0) return Array.Empty<PointF>();
        return _strokes[_strokes.Count - 1].Points;
    }

    /// <summary>pointer, idea, closed, or empty. View space only.</summary>
    public static string PeekClass() => _class;

    /// <summary>Hide the linger copy. The points stay until Clear, so a lesson can redraw them.</summary>
    public static void HideInk()
    {
        RhinoApp.InvokeOnUiThread(new Action(CloseInk));
    }

    /// <summary>Note for the next vision call. The stroke stays until the lesson redraws it or the turn ends.</summary>
    public static string TakeNote()
    {
        var note = _note;
        _note = "";
        return note;
    }

    private readonly struct Hit
    {
        public Hit(string id, RectangleF rect, string label)
        {
            Id = id;
            Rect = rect;
            Label = label;
        }

        public string Id { get; }
        public RectangleF Rect { get; }
        public string Label { get; }
    }

    private static Hit[] Layout()
    {
        const float x = 8f;
        const float w = 56f;
        const float h = 22f;
        const float gap = 4f;
        float Row(int col) => x + col * (w + gap);
        return new[]
        {
            new Hit("pen", new RectangleF(Row(0), 8, w, h), "Pen"),
            new Hit("point", new RectangleF(Row(1), 8, w, h), "Point"),
            new Hit("erase", new RectangleF(Row(2), 8, w, h), "Erase"),
            new Hit("undo", new RectangleF(Row(3), 8, w, h), "Undo"),
            new Hit("fine", new RectangleF(Row(0), 34, w, h), "Fine"),
            new Hit("mid", new RectangleF(Row(1), 34, w, h), "Mid"),
            new Hit("bold", new RectangleF(Row(2), 34, w, h), "Bold"),
            new Hit("sketch", new RectangleF(Row(3), 34, w, h), "Sketch"),
        };
    }

    private static void ShowTools()
    {
        CloseTools();
        var bounds = ViewBounds();
        const int w = 252;
        const int h = 78;
        var drawable = new Drawable { Size = new Size(w, h) };
        drawable.Paint += (_, e) => PaintTools(e.Graphics, w, h);
        drawable.MouseUp += (_, e) =>
        {
            if (e.Buttons != MouseButtons.None && e.Buttons != MouseButtons.Primary) return;
            OnToolClick(e.Location);
        };
        var form = new Form
        {
            Title = "Doud",
            WindowStyle = WindowStyle.None,
            ShowInTaskbar = false,
            Resizable = false,
            Topmost = true,
            Size = new Size(w, h),
            Location = new Point(bounds.Right - w - 24, bounds.Bottom - h - 64),
            Content = drawable,
            BackgroundColor = Chrome,
        };
        _tools = form;
        _toolPad = drawable;
        form.Show();
    }

    private static void OnToolClick(PointF at)
    {
        foreach (var hit in Layout())
        {
            if (at.X < hit.Rect.Left || at.X > hit.Rect.Right || at.Y < hit.Rect.Top || at.Y > hit.Rect.Bottom)
                continue;
            switch (hit.Id)
            {
                case "pen":
                    _tool = Tool.Pen;
                    break;
                case "point":
                    _tool = Tool.Pointer;
                    break;
                case "erase":
                    _tool = Tool.Eraser;
                    break;
                case "undo":
                    Undo();
                    break;
                case "fine":
                    _width = 2f;
                    break;
                case "mid":
                    _width = 4f;
                    break;
                case "bold":
                    _width = 8f;
                    break;
                case "sketch":
                    BeginOneStroke();
                    break;
            }
            _toolPad?.Invalidate();
            return;
        }
    }

    private static void PaintTools(Graphics g, int width, int height)
    {
        g.FillRectangle(Chrome, 0, 0, width, height);
        var font = new Font(SystemFont.Default, 9);
        foreach (var hit in Layout())
        {
            var on = hit.Id switch
            {
                "pen" => _tool == Tool.Pen,
                "point" => _tool == Tool.Pointer,
                "erase" => _tool == Tool.Eraser,
                "fine" => Math.Abs(_width - 2f) < 0.1f,
                "mid" => Math.Abs(_width - 4f) < 0.1f,
                "bold" => Math.Abs(_width - 8f) < 0.1f,
                _ => false,
            };
            var label = on ? OnTeal : hit.Id == "undo" && _undo.Count == 0 ? Muted : Ink;
            if (hit.Id == "sketch")
            {
                g.FillRectangle(Teal, hit.Rect);
                g.DrawText(font, OnTeal, hit.Rect.Left + 8, hit.Rect.Top + 4, hit.Label);
                continue;
            }
            if (on) g.FillRectangle(Teal, hit.Rect);
            else
            {
                using var border = new Pen(Muted, 1);
                g.DrawRectangle(border, hit.Rect);
            }
            g.DrawText(font, label, hit.Rect.Left + 8, hit.Rect.Top + 4, hit.Label);
        }
        g.DrawText(font, Muted, 8, 60, "Drag, then release. Ink stays off the file.");
    }

    private static void Undo()
    {
        if (_undo.Count == 0) return;
        _undo.RemoveAt(_undo.Count - 1);
        _strokes.Clear();
        if (_undo.Count > 0)
        {
            foreach (var stroke in _undo[_undo.Count - 1]) _strokes.Add(CloneStroke(stroke));
        }
        RebuildNote();
        ShowInk(ViewBounds());
    }

    private static void ShowGlass()
    {
        CloseGlass();
        CloseInk();
        HeyDoodOverlay.DropSuggest();
        _points.Clear();
        var bounds = ViewBounds();
        var drawable = new Drawable { Size = new Size(bounds.Width, bounds.Height) };
        drawable.MouseDown += (_, e) =>
        {
            if (e.Buttons != MouseButtons.Primary) return;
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
            Commit(bounds);
            CloseGlass();
            ShowInk(bounds);
            _tools?.BringToFront();
        };
        drawable.Paint += (_, e) => PaintGlass(e.Graphics, bounds);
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
        glass.KeyDown += (_, e) =>
        {
            if (e.Key != Keys.Escape) return;
            _points.Clear();
            CloseGlass();
            ShowInk(bounds);
            _tools?.BringToFront();
        };
        _glass = glass;
        glass.Show();
        _tools?.BringToFront();
    }

    private static void PaintGlass(Graphics g, Rectangle bounds)
    {
        var shown = _tool == Tool.Eraser && _points.Count > 0 ? Rubbed(bounds, _points) : _strokes;
        foreach (var stroke in shown)
            PaintUser(g, ToLocal(stroke.Points, bounds), stroke.Width, stroke.Tool == "pointer");
        if (_tool == Tool.Eraser && _points.Count > 1)
        {
            using var rub = new Pen(Muted, Math.Max(10f, _width * 2.5f));
            for (var i = 1; i < _points.Count; i++)
                g.DrawLine(rub, _points[i - 1], _points[i]);
            return;
        }
        if (_points.Count < 2) return;
        var plane = AsPlane(_points);
        if (_tool == Tool.Pen) plane = HeyDoodCoach.Streamline(plane, 0.45);
        PaintUser(g, FromPlane(plane), _width, _tool == Tool.Pointer);
    }

    private static void Commit(Rectangle bounds)
    {
        if (_points.Count == 0 || bounds.Width < 1 || bounds.Height < 1)
        {
            _points.Clear();
            return;
        }
        if (_tool == Tool.Eraser)
        {
            var before = InkKey();
            var next = Rubbed(bounds, _points);
            _points.Clear();
            if (InkKeyOf(next) == before) return;
            _strokes.Clear();
            _strokes.AddRange(next);
            PushUndo();
            RebuildNote();
            return;
        }

        var plane = AsPlane(_points);
        if (_tool == Tool.Pen) plane = HeyDoodCoach.Streamline(plane, 0.45);
        var simplified = Simplify(FromPlane(plane), 12);
        if (_tool == Tool.Pointer && simplified.Count == 1)
            simplified.Add(new PointF(simplified[0].X + 1f, simplified[0].Y + 1f));
        if (simplified.Count < 2)
        {
            _points.Clear();
            return;
        }
        float minX = simplified[0].X, maxX = minX, minY = simplified[0].Y, maxY = minY;
        foreach (var p in simplified)
        {
            if (p.X < minX) minX = p.X;
            if (p.X > maxX) maxX = p.X;
            if (p.Y < minY) minY = p.Y;
            if (p.Y > maxY) maxY = p.Y;
        }
        if (_tool == Tool.Pen && maxX - minX < 8f && maxY - minY < 8f)
        {
            _points.Clear();
            return;
        }
        var norm = new List<PointF>(simplified.Count);
        foreach (var p in simplified)
            norm.Add(new PointF(Clamp01(p.X / bounds.Width), Clamp01(p.Y / bounds.Height)));
        _strokes.Add(new Stroke
        {
            Points = norm,
            Width = _width,
            Tool = _tool == Tool.Pointer ? "pointer" : "pen",
        });
        if (_strokes.Count > 24) _strokes.RemoveAt(0);
        _points.Clear();
        PushUndo();
        RebuildNote();
    }

    private static List<Stroke> Rubbed(Rectangle bounds, IReadOnlyList<PointF> eraserPixels)
    {
        var marks = new List<HeyDoodCoach.ChromeMark>();
        foreach (var stroke in _strokes)
        {
            var local = new List<PointF>(stroke.Points.Count);
            foreach (var p in stroke.Points)
                local.Add(new PointF(bounds.Width * p.X, bounds.Height * p.Y));
            marks.Add(new HeyDoodCoach.ChromeMark
            {
                Points = AsPlane(local),
                Tool = stroke.Tool,
                Width = stroke.Width,
            });
        }
        var rubbed = HeyDoodCoach.EraseStrokes(marks, AsPlane(eraserPixels), Math.Max(10.0, _width * 2.5));
        var next = new List<Stroke>();
        foreach (var mark in rubbed)
        {
            var norm = new List<PointF>();
            foreach (var p in mark.Points)
            {
                norm.Add(new PointF(
                    Clamp01((float)(p.Nx / bounds.Width)),
                    Clamp01((float)(p.Ny / bounds.Height))));
            }
            if (norm.Count < 2) continue;
            next.Add(new Stroke { Points = norm, Width = (float)mark.Width, Tool = mark.Tool });
        }
        return next;
    }

    private static List<PointF> ToLocal(IReadOnlyList<PointF> norm, Rectangle bounds)
    {
        var local = new List<PointF>(norm.Count);
        foreach (var p in norm)
            local.Add(new PointF(bounds.Width * p.X, bounds.Height * p.Y));
        return local;
    }

    private static void RebuildNote()
    {
        if (_strokes.Count == 0)
        {
            _note = "";
            _class = "";
            return;
        }
        var marks = new List<HeyDoodCoach.ChromeMark>(_strokes.Count);
        foreach (var stroke in _strokes)
        {
            marks.Add(new HeyDoodCoach.ChromeMark
            {
                Points = stroke.Points.Select(p => new HeyDoodCoach.SketchPoint { Nx = p.X, Ny = p.Y }).ToList(),
                Tool = stroke.Tool,
                Width = stroke.Width,
            });
        }
        _class = HeyDoodCoach.ClassifyTurn(marks);
        var cls = _class.Length == 0 ? "none" : _class;
        if (_strokes.Count == 1)
        {
            var bits = FormatPoints(_strokes[0].Points);
            _note = "The user sketched a stroke. Points: " + bits
                + ". Class: " + cls
                + ". Sketch a suggestion back. The stroke is not in the file.";
            return;
        }
        var parts = new List<string>(_strokes.Count);
        for (var i = 0; i < _strokes.Count; i++)
        {
            var one = HeyDoodCoach.ClassifyStroke(marks[i].Points, marks[i].Tool);
            parts.Add("Stroke " + (i + 1) + " (" + (one.Length == 0 ? "none" : one) + "): " + FormatPoints(_strokes[i].Points));
        }
        _note = "The user sketched " + _strokes.Count + " strokes. " + string.Join(". ", parts)
            + ". Class: " + cls
            + ". Sketch a suggestion back. The strokes are not in the file.";
    }

    private static string FormatPoints(IReadOnlyList<PointF> points)
    {
        var bits = new List<string>(points.Count);
        foreach (var p in points)
            bits.Add(FormattableString.Invariant($"{p.X:0.00},{p.Y:0.00}"));
        return string.Join(" ", bits);
    }

    private static void PushUndo()
    {
        _undo.Add(_strokes.Select(CloneStroke).ToList());
        if (_undo.Count > 24) _undo.RemoveAt(0);
    }

    private static string InkKey() => InkKeyOf(_strokes);

    private static string InkKeyOf(IReadOnlyList<Stroke> strokes)
    {
        var bits = new List<string>();
        foreach (var stroke in strokes)
            bits.Add(stroke.Tool + ":" + FormatPoints(stroke.Points));
        return string.Join("|", bits);
    }

    private static Stroke CloneStroke(Stroke src)
    {
        return new Stroke
        {
            Points = src.Points.Select(p => new PointF(p.X, p.Y)).ToList(),
            Width = src.Width,
            Tool = src.Tool,
        };
    }

    private static List<HeyDoodCoach.SketchPoint> AsPlane(IReadOnlyList<PointF> points)
    {
        var list = new List<HeyDoodCoach.SketchPoint>(points.Count);
        foreach (var p in points)
            list.Add(new HeyDoodCoach.SketchPoint { Nx = p.X, Ny = p.Y });
        return list;
    }

    private static List<PointF> FromPlane(IReadOnlyList<HeyDoodCoach.SketchPoint> points)
    {
        var list = new List<PointF>(points.Count);
        foreach (var p in points)
            list.Add(new PointF((float)p.Nx, (float)p.Ny));
        return list;
    }

    private static List<PointF> Simplify(List<PointF> points, int max)
    {
        if (points.Count <= max) return new List<PointF>(points);
        var kept = new List<PointF> { points[0] };
        var step = (points.Count - 1) / (double)(max - 1);
        for (var i = 1; i < max - 1; i++)
            kept.Add(points[(int)Math.Round(i * step)]);
        kept.Add(points[points.Count - 1]);
        return kept;
    }

    private static void ShowInk(Rectangle bounds)
    {
        CloseInk();
        if (bounds.Width < 40 || bounds.Height < 40) return;
        foreach (var stroke in _strokes)
            AddInkForm(bounds, stroke);
        _tools?.BringToFront();
        if (_inkForms.Count == 0) return;
        var timer = new UITimer { Interval = 12 };
        timer.Elapsed += (_, _) =>
        {
            timer.Stop();
            CloseInk();
        };
        _inkHide = timer;
        timer.Start();
    }

    private static void AddInkForm(Rectangle bounds, Stroke stroke)
    {
        if (stroke.Points.Count < 2) return;
        float minX = float.MaxValue, minY = float.MaxValue, maxX = float.MinValue, maxY = float.MinValue;
        var local = new List<PointF>(stroke.Points.Count);
        foreach (var p in stroke.Points)
        {
            var x = bounds.Left + bounds.Width * p.X;
            var y = bounds.Top + bounds.Height * p.Y;
            local.Add(new PointF(x, y));
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
        }
        var pad = 14f + stroke.Width;
        minX = Math.Max(bounds.Left, minX - pad);
        minY = Math.Max(bounds.Top, minY - pad);
        maxX = Math.Min(bounds.Right, maxX + pad);
        maxY = Math.Min(bounds.Bottom, maxY + pad);
        var width = Math.Max(24, (int)Math.Ceiling(maxX - minX));
        var height = Math.Max(24, (int)Math.Ceiling(maxY - minY));
        for (var i = 0; i < local.Count; i++)
            local[i] = new PointF(local[i].X - minX, local[i].Y - minY);
        var drawable = new Drawable();
        var drawWidth = stroke.Width;
        var ring = stroke.Tool == "pointer";
        drawable.Paint += (_, e) => PaintUser(e.Graphics, local, drawWidth, ring);
        var form = new Form
        {
            Title = "Doud",
            WindowStyle = WindowStyle.None,
            ShowInTaskbar = false,
            Resizable = false,
            Topmost = true,
            Size = new Size(width, height),
            Location = new Point((int)minX, (int)minY),
            Content = drawable,
            BackgroundColor = Color.FromArgb(0, 0, 0, 1),
        };
        _inkForms.Add(form);
        form.Show();
    }

    private static void PaintUser(Graphics g, IReadOnlyList<PointF> points, float width, bool ring)
    {
        if (points.Count < 2) return;
        using var pen = new Pen(UserInk, Math.Max(1f, width));
        for (var i = 1; i < points.Count; i++)
            g.DrawLine(pen, points[i - 1], points[i]);
        if (!ring) return;
        var end = points[points.Count - 1];
        g.DrawEllipse(pen, end.X - 6, end.Y - 6, 12, 12);
    }

    private static void CloseInk()
    {
        try { _inkHide?.Stop(); } catch { /* timer already dead */ }
        _inkHide = null;
        var forms = _inkForms.ToList();
        _inkForms.Clear();
        foreach (var form in forms)
        {
            try { form.Close(); } catch { /* already closed */ }
        }
    }

    private static void CloseGlass()
    {
        var glass = _glass;
        _glass = null;
        _points.Clear();
        if (glass is null) return;
        try { glass.Close(); } catch { /* already closed */ }
    }

    private static void CloseTools()
    {
        var form = _tools;
        _tools = null;
        _toolPad = null;
        if (form is null) return;
        try { form.Close(); } catch { /* already closed */ }
    }

    private static Rectangle ViewBounds()
    {
        return RhinoEtoApp.MainWindow?.Bounds ?? new Rectangle(80, 80, 1200, 800);
    }

    private static float Clamp01(float value)
    {
        if (value < 0f) return 0f;
        if (value > 1f) return 1f;
        return value;
    }
}
