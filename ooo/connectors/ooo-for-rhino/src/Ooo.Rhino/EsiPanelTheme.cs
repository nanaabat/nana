using System;
using Eto.Drawing;
using Eto.Forms;

namespace Ooo.Rhino;

/// <summary>
/// Esi workspace tokens mirrored into Rhino Eto (see new/esi app/globals.css).
/// Dark is default (matches most Rhino workspaces); light when Rhino chrome is bright.
/// </summary>
internal static class EsiPanelTheme
{
    public static readonly Color DarkBg = Color.FromArgb(26, 26, 28);
    public static readonly Color DarkSurface = Color.FromArgb(36, 36, 40);
    public static readonly Color DarkText = Color.FromArgb(228, 228, 231);
    public static readonly Color DarkMuted = Color.FromArgb(161, 161, 170);
    public static readonly Color DarkAccent = Color.FromArgb(244, 244, 245);
    public static readonly Color DarkBorder = Color.FromArgb(63, 63, 70);
    /// <summary>Hover / scrub peek (DaVinci / Premiere playhead feel: warm, not selection).</summary>
    public static readonly Color DarkPeekBg = Color.FromArgb(58, 48, 28);
    public static readonly Color DarkPeekFg = Color.FromArgb(255, 196, 88);
    /// <summary>Click / Land here (cool stay highlight, distinct from peek).</summary>
    public static readonly Color DarkHereBg = Color.FromArgb(36, 64, 120);
    public static readonly Color DarkHereFg = Color.FromArgb(232, 240, 255);
    public static readonly Color DarkSealRowBg = Color.FromArgb(32, 34, 42);

    public static readonly Color LightBg = Color.FromArgb(255, 255, 255);
    public static readonly Color LightSurface = Color.FromArgb(244, 244, 245);
    public static readonly Color LightText = Color.FromArgb(20, 20, 20);
    public static readonly Color LightMuted = Color.FromArgb(72, 72, 74);
    public static readonly Color LightAccent = Color.FromArgb(20, 20, 20);
    public static readonly Color LightBorder = Color.FromArgb(228, 228, 231);
    public static readonly Color LightPeekBg = Color.FromArgb(255, 236, 200);
    public static readonly Color LightPeekFg = Color.FromArgb(120, 64, 0);
    public static readonly Color LightHereBg = Color.FromArgb(210, 228, 255);
    public static readonly Color LightHereFg = Color.FromArgb(12, 40, 96);
    public static readonly Color LightSealRowBg = Color.FromArgb(236, 238, 244);

    public static bool IsLight { get; private set; }

    public static Color Bg => IsLight ? LightBg : DarkBg;
    public static Color Surface => IsLight ? LightSurface : DarkSurface;
    public static Color Text => IsLight ? LightText : DarkText;
    public static Color Muted => IsLight ? LightMuted : DarkMuted;
    public static Color Accent => IsLight ? LightAccent : DarkAccent;
    public static Color OnAccent => IsLight ? LightBg : DarkBg;
    public static Color Border => IsLight ? LightBorder : DarkBorder;
    public static Color PeekBg => IsLight ? LightPeekBg : DarkPeekBg;
    public static Color PeekFg => IsLight ? LightPeekFg : DarkPeekFg;
    public static Color HereBg => IsLight ? LightHereBg : DarkHereBg;
    public static Color HereFg => IsLight ? LightHereFg : DarkHereFg;
    public static Color SealRowBg => IsLight ? LightSealRowBg : DarkSealRowBg;

    /// <summary>II.I profile primary (filled accent, on-accent ink).</summary>
    public static void StylePrimary(Button button)
    {
        if (button is null) return;
        try
        {
            button.BackgroundColor = Accent;
            button.TextColor = OnAccent;
        }
        catch
        {
            button.TextColor = Text;
        }
    }

    /// <summary>Quiet control. Never competes with the one filled action.</summary>
    public static void StyleQuiet(Button button)
    {
        if (button is null) return;
        try
        {
            button.BackgroundColor = Surface;
            button.TextColor = Muted;
        }
        catch
        {
            button.TextColor = Muted;
        }
    }

    /// <summary>II.I profile outline chip. <paramref name="on"/> inverts like a selected pill.</summary>
    public static void StyleChip(Button button, bool on)
    {
        if (button is null) return;
        try
        {
            if (on)
            {
                button.BackgroundColor = Accent;
                button.TextColor = OnAccent;
            }
            else
            {
                button.BackgroundColor = Surface;
                button.TextColor = Text;
            }
        }
        catch
        {
            button.TextColor = Text;
        }
    }

    /// <summary>Pick light vs dark from Rhino command-prompt background when available.</summary>
    public static void RefreshFromRhinoAppearance()
    {
        try
        {
            var c = global::Rhino.ApplicationSettings.AppearanceSettings.CommandPromptBackgroundColor;
            // Relative luminance (sRGB approx). Bright chrome → light Esi tokens.
            var lum = (0.2126 * c.R + 0.7152 * c.G + 0.0722 * c.B) / 255.0;
            IsLight = lum > 0.55;
        }
        catch
        {
            IsLight = false;
        }
    }

    public static void ApplyTo(Control root)
    {
        if (root is null) return;
        RefreshFromRhinoAppearance();
        ApplyToRecursive(root);
    }

    static void ApplyToRecursive(Control root)
    {
        TrySetBg(root, Bg);
        if (root is Container container)
        {
            foreach (var child in container.Controls)
                ApplyToRecursive(child);
        }
        if (root is Label label)
        {
            if (label.TextColor == Colors.Gray || label.TextColor == Colors.DarkGray)
                label.TextColor = Muted;
            else if (label.TextColor == Colors.Black || label.TextColor == default || !IsLight)
                label.TextColor = Text;
        }
        if (root is Button button)
        {
            button.TextColor = Text;
        }
        if (root is TextBox textBox)
        {
            textBox.BackgroundColor = Surface;
            textBox.TextColor = Text;
        }
        if (root is GridView grid)
        {
            grid.BackgroundColor = Surface;
            grid.Border = BorderType.None;
        }
        if (root is DropDown drop)
        {
            try
            {
                drop.BackgroundColor = Surface;
                drop.TextColor = Text;
            }
            catch
            {
                // Host may ignore.
            }
        }
    }

    static void TrySetBg(Control c, Color color)
    {
        try
        {
            c.BackgroundColor = color;
        }
        catch
        {
            // Some Eto hosts ignore BackgroundColor.
        }
    }
}
