using System;
using System.Reflection;
using Eto.Drawing;
using Eto.Forms;

namespace Ooo.Rhino;

/// <summary>
/// Soft floating card (Pinterest / Cursor-sidebar feel): inset margins + heavy fillets.
/// Rhino Eto ignores plain CornerRadius on most controls; we paint + force WPF Border chrome.
/// </summary>
internal sealed class EsiSoftCard : Panel
{
    public float Radius { get; set; } = EsiPanelTheme.CardRadius;
    public Color CardFill { get; set; } = EsiPanelTheme.Surface;
    public Color CardBorder { get; set; } = EsiPanelTheme.Border;

    private readonly Drawable _paint;
    private readonly Panel _body;
    private bool _wired;

    public EsiSoftCard()
    {
        BackgroundColor = Colors.Transparent;
        Padding = 0;

        _paint = new Drawable
        {
            BackgroundColor = Colors.Transparent,
        };
        _paint.Paint += OnPaintCard;

        _body = new Panel
        {
            BackgroundColor = Colors.Transparent,
            Padding = new Padding(EsiPanelTheme.CardPadding),
        };

        // Paint sits under body via PixelLayout so fillets are always visible.
        var stack = new PixelLayout();
        stack.Add(_paint, 0, 0);
        stack.Add(_body, 0, 0);
        base.Content = stack;

        SizeChanged += (_, _) => SyncPaintSize();
        LoadComplete += (_, _) =>
        {
            SyncPaintSize();
            WireSoftChrome();
        };
    }

    /// <summary>Inner content host (put the Dood stack here).</summary>
    public new Control Content
    {
        get => _body.Content;
        set => _body.Content = value;
    }

    void SyncPaintSize()
    {
        var w = Math.Max(0, Width);
        var h = Math.Max(0, Height);
        if (_paint.Width != w || _paint.Height != h)
        {
            _paint.Size = new Size(w, h);
            _body.Size = new Size(w, h);
        }
        _paint.Invalidate();
        WireSoftChrome();
    }

    void OnPaintCard(object? sender, PaintEventArgs e)
    {
        var g = e.Graphics;
        g.AntiAlias = true;
        var pad = 0.5f;
        var rect = new RectangleF(pad, pad, Math.Max(0, _paint.Width - 1f), Math.Max(0, _paint.Height - 1f));
        if (rect.Width < 4 || rect.Height < 4) return;

        var r = Math.Min(Radius, Math.Min(rect.Width, rect.Height) / 2f);
        using var path = SoftGeometry.RoundRect(rect, r);
        g.FillPath(CardFill, path);
        g.DrawPath(new Pen(CardBorder, 1f), path);
    }

    void WireSoftChrome()
    {
        SoftNative.Apply(this, Radius, CardFill);
        SoftNative.Apply(_body, Radius, Colors.Transparent);
        if (_wired) return;
        _wired = true;
    }
}

/// <summary>Soft pill / chip drawn by Eto (Cursor sidebar highlight feel).</summary>
internal sealed class SoftChipButton : Drawable
{
    string _text = "";
    bool _on;
    bool _primary;
    bool _hover;

    public SoftChipButton()
    {
        Height = 28;
        Cursor = Cursors.Pointer;
        BackgroundColor = Colors.Transparent;
    }

    public string Text
    {
        get => _text;
        set
        {
            _text = value ?? "";
            Invalidate();
        }
    }

    public bool On
    {
        get => _on;
        set
        {
            _on = value;
            Invalidate();
        }
    }

    public bool Primary
    {
        get => _primary;
        set
        {
            _primary = value;
            Invalidate();
        }
    }

    public float Radius { get; set; } = EsiPanelTheme.ChipRadius;

    public event EventHandler? Click;

    protected override void OnPaint(PaintEventArgs e)
    {
        var g = e.Graphics;
        g.AntiAlias = true;
        var rect = new RectangleF(0.5f, 0.5f, Math.Max(0, Width - 1f), Math.Max(0, Height - 1f));
        if (rect.Width < 2 || rect.Height < 2) return;

        var r = Math.Min(Radius, rect.Height / 2f);
        Color fill;
        Color ink;
        if (_primary)
        {
            fill = EsiPanelTheme.Accent;
            ink = EsiPanelTheme.OnAccent;
        }
        else if (_on)
        {
            fill = EsiPanelTheme.Accent;
            ink = EsiPanelTheme.OnAccent;
        }
        else if (_hover)
        {
            fill = EsiPanelTheme.SealRowBg;
            ink = EsiPanelTheme.Text;
        }
        else
        {
            fill = EsiPanelTheme.Surface;
            ink = EsiPanelTheme.Text;
        }

        using var path = SoftGeometry.RoundRect(rect, r);
        g.FillPath(fill, path);
        if (!_primary && !_on)
            g.DrawPath(new Pen(EsiPanelTheme.Border, 1f), path);

        var font = SystemFonts.Default();
        if (font.Size > 9.5f)
            font = new Font(font.Family, 9f);
        var size = g.MeasureString(font, _text);
        var x = (rect.Width - size.Width) / 2f;
        var y = (rect.Height - size.Height) / 2f;
        g.DrawText(font, ink, x, y, _text);
    }

    protected override void OnMouseEnter(MouseEventArgs e)
    {
        _hover = true;
        Invalidate();
        base.OnMouseEnter(e);
    }

    protected override void OnMouseLeave(MouseEventArgs e)
    {
        _hover = false;
        Invalidate();
        base.OnMouseLeave(e);
    }

    protected override void OnMouseDown(MouseEventArgs e)
    {
        if (e.Buttons == MouseButtons.Primary)
            Click?.Invoke(this, EventArgs.Empty);
        base.OnMouseDown(e);
    }

    protected override void OnSizeChanged(EventArgs e)
    {
        base.OnSizeChanged(e);
        Invalidate();
    }
}

internal static class SoftGeometry
{
    public static IGraphicsPath RoundRect(RectangleF rect, float radius)
    {
        var path = new GraphicsPath();
        var r = Math.Max(0.1f, radius);
        var d = r * 2f;
        if (d > rect.Width) d = rect.Width;
        if (d > rect.Height) d = rect.Height;
        r = d / 2f;

        path.AddArc(rect.X, rect.Y, d, d, 180, 90);
        path.AddArc(rect.Right - d, rect.Y, d, d, 270, 90);
        path.AddArc(rect.Right - d, rect.Bottom - d, d, d, 0, 90);
        path.AddArc(rect.X, rect.Bottom - d, d, d, 90, 90);
        path.CloseFigure();
        return path;
    }
}

/// <summary>
/// Force filleted WPF chrome: find template Border in the visual tree (Button/TextBox/Panel)
/// and set CornerRadius; keep a rounded Clip in sync with SizeChanged.
/// </summary>
internal static class SoftNative
{
    public static void Apply(Control control, double radius, Color? fill = null)
    {
        if (control is null || radius <= 0) return;
        try
        {
            void Go()
            {
                try
                {
                    var native = NativeFrameworkElement(control);
                    if (native is null) return;
                    if (TryRoundBorders(native, radius, fill)) return;
                    ApplyRoundedClip(native, radius);
                }
                catch
                {
                    // ignore platform misses
                }
            }

            control.SizeChanged -= OnSize;
            control.SizeChanged += OnSize;
            void OnSize(object? s, EventArgs e) => Go();

            Go();
            Application.Instance?.AsyncInvoke(Go);
        }
        catch
        {
            // ignore
        }
    }

    static object? NativeFrameworkElement(Control control)
    {
        var handler = control.Handler;
        if (handler is null) return null;
        var ht = handler.GetType();
        return ht.GetProperty("Control", BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic)
                   ?.GetValue(handler)
               ?? ht.GetProperty("ContainerControl", BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic)
                   ?.GetValue(handler);
    }

    static bool TryRoundBorders(object native, double radius, Color? fill)
    {
        var found = false;
        WalkVisual(native, node =>
        {
            if (!IsBorder(node)) return;
            if (SetCornerRadius(node, radius))
            {
                found = true;
                if (fill is Color c && c.A > 0)
                    TrySetBackground(node, c);
            }
        });
        return found;
    }

    static void WalkVisual(object node, Action<object> visit)
    {
        visit(node);
        var vth = Type.GetType("System.Windows.Media.VisualTreeHelper, PresentationCore");
        if (vth is null) return;
        var countM = vth.GetMethod("GetChildrenCount", BindingFlags.Public | BindingFlags.Static);
        var childM = vth.GetMethod("GetChild", BindingFlags.Public | BindingFlags.Static);
        if (countM is null || childM is null) return;
        int count;
        try { count = (int)countM.Invoke(null, new[] { node })!; }
        catch { return; }
        for (var i = 0; i < count; i++)
        {
            object? child;
            try { child = childM.Invoke(null, new object[] { node, i }); }
            catch { continue; }
            if (child is not null)
                WalkVisual(child, visit);
        }
    }

    static bool IsBorder(object node)
    {
        var n = node.GetType().Name;
        return n == "Border" || n.EndsWith(".Border", StringComparison.Ordinal);
    }

    static bool SetCornerRadius(object border, double radius)
    {
        var prop = border.GetType().GetProperty("CornerRadius");
        if (prop is null || !prop.CanWrite) return false;
        object? value;
        try { value = Activator.CreateInstance(prop.PropertyType, radius); }
        catch
        {
            try { value = Activator.CreateInstance(prop.PropertyType, radius, radius, radius, radius); }
            catch { return false; }
        }
        prop.SetValue(border, value);
        return true;
    }

    static void TrySetBackground(object border, Color color)
    {
        try
        {
            var brushType = Type.GetType("System.Windows.Media.SolidColorBrush, PresentationCore");
            var colorType = Type.GetType("System.Windows.Media.Color, PresentationCore");
            if (brushType is null || colorType is null) return;
            var fromArgb = colorType.GetMethod("FromArgb", BindingFlags.Public | BindingFlags.Static, null,
                new[] { typeof(byte), typeof(byte), typeof(byte), typeof(byte) }, null);
            if (fromArgb is null) return;
            var wpfColor = fromArgb.Invoke(null, new object[]
            {
                ChannelByte(color.A),
                ChannelByte(color.R),
                ChannelByte(color.G),
                ChannelByte(color.B),
            });
            var brush = Activator.CreateInstance(brushType, wpfColor);
            border.GetType().GetProperty("Background")?.SetValue(border, brush);
        }
        catch
        {
            // ignore
        }
    }

    static void ApplyRoundedClip(object native, double radius)
    {
        var feType = native.GetType();
        var clipProp = feType.GetProperty("Clip");
        var widthProp = feType.GetProperty("ActualWidth");
        var heightProp = feType.GetProperty("ActualHeight");
        if (clipProp is null || widthProp is null || heightProp is null) return;

        var w = Convert.ToDouble(widthProp.GetValue(native) ?? 0.0);
        var h = Convert.ToDouble(heightProp.GetValue(native) ?? 0.0);
        if (w < 4 || h < 4) return;

        var rectType = Type.GetType("System.Windows.Rect, WindowsBase");
        var geoType = Type.GetType("System.Windows.Media.RectangleGeometry, PresentationCore");
        if (rectType is null || geoType is null) return;
        var rect = Activator.CreateInstance(rectType, 0.0, 0.0, w, h);
        var geo = Activator.CreateInstance(geoType, rect, radius, radius);
        clipProp.SetValue(native, geo);
    }

    static byte ChannelByte(float channel)
    {
        if (channel <= 1.0f)
            return (byte)Math.Max(0, Math.Min(255, (int)Math.Round(channel * 255f)));
        return (byte)Math.Max(0, Math.Min(255, (int)Math.Round(channel)));
    }
}
