using System;
using System.Reflection;
using Eto.Drawing;
using Eto.Forms;

namespace Ooo.Rhino;

/// <summary>Soft floating card: light surface, quiet radius — not a Pinterest egg.</summary>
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
        // Inset so AA fringe is not clipped; soft hairline like Connect bubble.
        var pad = 1f;
        var rect = new RectangleF(pad, pad, Math.Max(0, _paint.Width - 2f), Math.Max(0, _paint.Height - 2f));
        if (rect.Width < 4 || rect.Height < 4) return;

        var r = Math.Min(Radius, Math.Min(rect.Width, rect.Height) / 2f);
        using var path = SoftGeometry.RoundRect(rect, r);
        g.FillPath(CardFill, path);
        SoftGeometry.DrawSoftStroke(g, path, CardBorder);
    }

    void WireSoftChrome()
    {
        // Outer card chrome only — never SoftNative the body (nested content).
        SoftNative.Apply(this, Radius);
        if (_wired) return;
        _wired = true;
    }
}

/// <summary>Soft rect chip (update bubble, etc.). Uses theme radius — not a capsule.</summary>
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
        var pad = 1f;
        var rect = new RectangleF(pad, pad, Math.Max(0, Width - 2f), Math.Max(0, Height - 2f));
        if (rect.Width < 2 || rect.Height < 2) return;

        var r = Math.Min(Radius, Math.Min(rect.Width, rect.Height) / 2f);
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
            SoftGeometry.DrawSoftStroke(g, path, EsiPanelTheme.Border);

        var font = SystemFonts.Default();
        if (font.Size > 9.5f)
            font = new Font(font.Family, 9f);
        var size = g.MeasureString(font, _text);
        var x = rect.X + (rect.Width - size.Width) / 2f;
        var y = rect.Y + (rect.Height - size.Height) / 2f;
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

    /// <summary>
    /// Connect-bubble soft edge: wide translucent stroke under a hairline so curves
    /// AA instead of looking like a hard 1px WPF border.
    /// </summary>
    public static void DrawSoftStroke(Graphics g, IGraphicsPath path, Color border)
    {
        // Eto FromArgb is (r, g, b, a) — alpha last.
        g.DrawPath(new Pen(Color.FromArgb(border.Rb, border.Gb, border.Bb, 70), 2.4f), path);
        g.DrawPath(new Pen(Color.FromArgb(border.Rb, border.Gb, border.Bb, 160), 0.9f), path);
    }
}

/// <summary>
/// Soft WPF chrome for a single control.
/// Apply only to that control's chrome Border — never walk nested children
/// (SoftNative.Apply(card) used to capsule every button inside the panel).
/// Never force height/2. Never paint Border.Background (black-hole Dood).
/// </summary>
internal static class SoftNative
{
    public static void Apply(Control control, double radius, Color? fill = null, bool outlined = false)
    {
        // fill is intentionally ignored: Eto BackgroundColor + EsiSoftCard paint own fills.
        _ = fill;
        if (control is null || radius <= 0) return;
        try
        {
            var fieldLike = outlined || control is TextBox or DropDown;

            void Go()
            {
                try
                {
                    var native = NativeFrameworkElement(control);
                    if (native is null) return;
                    SoftenFrameworkElement(native);
                    // Soft fillet only — never balloon into a capsule.
                    var r = Math.Min(radius, 6.0);
                    if (TryRoundChrome(native, r, fieldLike)) return;
                    ApplyRoundedClip(native, r);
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

    static void SoftenFrameworkElement(object native)
    {
        // Soft edges without stair-stepping.
        TrySetBool(native, "SnapsToDevicePixels", false);
        TrySetBool(native, "UseLayoutRounding", false);
        try
        {
            var edgeMode = Type.GetType("System.Windows.Media.EdgeMode, PresentationCore");
            var renderOpts = Type.GetType("System.Windows.Media.RenderOptions, PresentationCore");
            if (edgeMode is null || renderOpts is null) return;
            var unspecified = Enum.Parse(edgeMode, "Unspecified");
            renderOpts.GetMethod("SetEdgeMode", BindingFlags.Public | BindingFlags.Static)
                ?.Invoke(null, new[] { native, unspecified });
        }
        catch
        {
            // ignore
        }
    }

    /// <summary>
    /// Round only this control's chrome Border (self or first Border child).
    /// Do not recurse into nested content — that recreated pill soup.
    /// </summary>
    static bool TryRoundChrome(object native, double radius, bool fieldLike)
    {
        var chrome = IsBorder(native) ? native : FirstBorderChild(native);
        if (chrome is null) return false;
        SoftenFrameworkElement(chrome);
        if (!SetCornerRadius(chrome, radius)) return false;
        if (fieldLike)
        {
            SetThickness(chrome, "BorderThickness", 1.0);
            SetBrush(chrome, "BorderBrush", EsiPanelTheme.Border);
        }
        else
        {
            SetThickness(chrome, "BorderThickness", 0.0);
        }
        return true;
    }

    static object? FirstBorderChild(object native)
    {
        var vth = Type.GetType("System.Windows.Media.VisualTreeHelper, PresentationCore");
        if (vth is null) return null;
        var countM = vth.GetMethod("GetChildrenCount", BindingFlags.Public | BindingFlags.Static);
        var childM = vth.GetMethod("GetChild", BindingFlags.Public | BindingFlags.Static);
        if (countM is null || childM is null) return null;
        int count;
        try { count = (int)countM.Invoke(null, new[] { native })!; }
        catch { return null; }
        for (var i = 0; i < count; i++)
        {
            object? child;
            try { child = childM.Invoke(null, new object[] { native, i }); }
            catch { continue; }
            if (child is not null && IsBorder(child))
                return child;
        }
        return null;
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

    static void SetThickness(object target, string propName, double uniform)
    {
        try
        {
            var prop = target.GetType().GetProperty(propName);
            if (prop is null || !prop.CanWrite) return;
            var thicknessType = prop.PropertyType;
            object? value;
            try { value = Activator.CreateInstance(thicknessType, uniform); }
            catch
            {
                try
                {
                    value = Activator.CreateInstance(
                        thicknessType, uniform, uniform, uniform, uniform);
                }
                catch { return; }
            }
            prop.SetValue(target, value);
        }
        catch
        {
            // ignore
        }
    }

    static void SetBrush(object target, string propName, Color color)
    {
        try
        {
            var prop = target.GetType().GetProperty(propName);
            if (prop is null || !prop.CanWrite) return;
            var brushType = Type.GetType(
                "System.Windows.Media.SolidColorBrush, PresentationCore");
            var colorType = Type.GetType("System.Windows.Media.Color, PresentationCore");
            if (brushType is null || colorType is null) return;
            var fromArgb = colorType.GetMethod(
                "FromArgb",
                BindingFlags.Public | BindingFlags.Static,
                null,
                new[] { typeof(byte), typeof(byte), typeof(byte), typeof(byte) },
                null);
            if (fromArgb is null) return;
            var mediaColor = fromArgb.Invoke(
                null,
                new object[]
                {
                    (byte)color.Ab,
                    (byte)color.Rb,
                    (byte)color.Gb,
                    (byte)color.Bb,
                });
            var brush = Activator.CreateInstance(brushType, mediaColor);
            prop.SetValue(target, brush);
        }
        catch
        {
            // ignore
        }
    }

    static void TrySetBool(object target, string propName, bool value)
    {
        try
        {
            var prop = target.GetType().GetProperty(propName);
            if (prop is null || !prop.CanWrite) return;
            if (prop.PropertyType == typeof(bool) || prop.PropertyType == typeof(bool?))
                prop.SetValue(target, value);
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
}
