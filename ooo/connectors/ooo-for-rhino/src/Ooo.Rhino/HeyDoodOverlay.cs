using System;
using Eto.Drawing;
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
        if (form is null) return;
        try { form.Close(); } catch { /* already closed */ }
    }

    private static void ShowOnUi(HeyDoodCoach.Lesson lesson)
    {
        CloseOnUi();
        var bounds = RhinoEtoApp.MainWindow?.Bounds ?? new Rectangle(80, 80, 1200, 800);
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
        form.Show();
        var timer = new UITimer { Interval = 12 };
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
            y += 30;
            if (y > height - 20) break;
        }
    }
}
