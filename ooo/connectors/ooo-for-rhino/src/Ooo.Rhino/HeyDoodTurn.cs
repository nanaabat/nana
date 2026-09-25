using System;
using Eto.Drawing;
using Eto.Forms;
using Rhino;
using Rhino.UI;

namespace Ooo.Rhino;

/// <summary>
/// Whose turn. "my turn" shows the dude mouse: a small badge that follows the
/// Rhino window corner while you sketch. It is chrome only. It never adds,
/// moves, or hides Working geometry. "your turn" takes it away.
/// </summary>
internal static class HeyDoodTurn
{
    private static Form? _badge;
    private static bool _yours;

    /// <summary>True while the person holds the pen (dude mouse on).</summary>
    public static bool IsYourTurn => _yours;

    public static void MyTurn()
    {
        _yours = true;
        RhinoApp.InvokeOnUiThread(new Action(ShowBadge));
    }

    public static void YourTurn()
    {
        _yours = false;
        HeyDoodSketch.Clear();
        RhinoApp.InvokeOnUiThread(new Action(HideBadge));
    }

    public static void Hide()
    {
        _yours = false;
        HeyDoodSketch.Clear();
        RhinoApp.InvokeOnUiThread(new Action(HideBadge));
    }

    private static void ShowBadge()
    {
        HideBadge();
        var bounds = RhinoEtoApp.MainWindow?.Bounds ?? new Rectangle(80, 80, 1200, 800);
        const int w = 168;
        const int h = 44;
        var drawable = new Drawable();
        drawable.Paint += (_, e) => Paint(e.Graphics, w, h);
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
            BackgroundColor = Color.FromArgb(28, 28, 28),
        };
        _badge = form;
        form.MouseUp += (_, _) => HeyDoodSketch.BeginOneStroke();
        form.Show();
    }

    private static void HideBadge()
    {
        var badge = _badge;
        _badge = null;
        if (badge is null) return;
        try { badge.Close(); } catch { /* already closed */ }
    }

    private static void Paint(Graphics g, int width, int height)
    {
        var accent = Color.FromArgb(45, 212, 191);
        var ink = Color.FromArgb(244, 244, 245);
        g.FillRectangle(Color.FromArgb(28, 28, 28), 0, 0, width, height);
        // Dude mouse: a pointer with a round head.
        using (var pen = new Pen(accent, 2.5f))
        {
            g.DrawLine(pen, 12, 10, 12, 32);
            g.DrawLine(pen, 12, 32, 18, 26);
            g.DrawLine(pen, 18, 26, 26, 30);
            g.DrawLine(pen, 12, 10, 27, 24);
            g.DrawLine(pen, 27, 24, 18, 26);
            g.DrawEllipse(pen, 28, 6, 8, 8);
        }
        g.DrawText(new Font(SystemFont.Bold, 11), ink, 46, 8, "Your turn");
        g.DrawText(new Font(SystemFont.Default, 9), accent, 46, 25, "click, drag once");
    }
}
