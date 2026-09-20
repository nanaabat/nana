using System;
using Eto.Drawing;
using Eto.Forms;

namespace Ooo.Rhino;

/// <summary>
/// Esi workspace tokens mirrored into Rhino Eto (see new/esi app/globals.css).
/// Soft card / chip radii match Pinterest cards + Cursor sidebar pills.
/// Dood Chronicle always uses the light tokens so first-open stays readable
/// (Rhino dark command-prompt chroma used to flip the whole panel into a void).
/// </summary>
internal static class EsiPanelTheme
{
    /// <summary>Inset from the Rhino dock edge (Cursor sidebar gutter feel).</summary>
    public const int PanelMargin = 16;
    public const int CardPadding = 14;
    /// <summary>Outer floating card (Pinterest-like).</summary>
    public const float CardRadius = 22f;
    /// <summary>Buttons / chips / fields — Connect-style full capsule.</summary>
    public const float ChipRadius = 16f;
    public const double FilletRadius = 16;

    public static readonly Color DarkBg = Color.FromArgb(26, 26, 28);
    public static readonly Color DarkSurface = Color.FromArgb(36, 36, 40);
    public static readonly Color DarkText = Color.FromArgb(228, 228, 231);
    public static readonly Color DarkMuted = Color.FromArgb(161, 161, 170);
    public static readonly Color DarkAccent = Color.FromArgb(244, 244, 245);
    public static readonly Color DarkBorder = Color.FromArgb(63, 63, 70);
    public static readonly Color DarkPeekBg = Color.FromArgb(58, 48, 28);
    public static readonly Color DarkPeekFg = Color.FromArgb(255, 196, 88);
    public static readonly Color DarkHereBg = Color.FromArgb(36, 64, 120);
    public static readonly Color DarkHereFg = Color.FromArgb(232, 240, 255);
    public static readonly Color DarkSealRowBg = Color.FromArgb(32, 34, 42);

    public static readonly Color LightBg = Color.FromArgb(245, 245, 245);
    public static readonly Color LightSurface = Color.FromArgb(255, 255, 255);
    public static readonly Color LightText = Color.FromArgb(20, 20, 20);
    public static readonly Color LightMuted = Color.FromArgb(72, 72, 74);
    public static readonly Color LightAccent = Color.FromArgb(20, 20, 20);
    /// <summary>Softer than zinc-200 so field hairlines match the Connect bubble edge.</summary>
    public static readonly Color LightBorder = Color.FromArgb(236, 236, 239);
    public static readonly Color LightPeekBg = Color.FromArgb(255, 236, 200);
    public static readonly Color LightPeekFg = Color.FromArgb(120, 64, 0);
    public static readonly Color LightHereBg = Color.FromArgb(210, 228, 255);
    public static readonly Color LightHereFg = Color.FromArgb(12, 40, 96);
    public static readonly Color LightSealRowBg = Color.FromArgb(236, 238, 244);

    /// <summary>Chronicle is light-locked so Rhino dark chrome never voids the panel.</summary>
    public static bool IsLight { get; private set; } = true;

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
        SoftNative.Apply(button, ChipRadius);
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
        SoftNative.Apply(button, ChipRadius);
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
        SoftNative.Apply(button, ChipRadius);
    }

    public static void StyleField(TextBox textBox)
    {
        if (textBox is null) return;
        try
        {
            textBox.BackgroundColor = Surface;
            textBox.TextColor = Text;
        }
        catch
        {
            // ignore
        }
        SoftNative.Apply(textBox, ChipRadius);
    }

    public static void StyleDrop(DropDown drop)
    {
        if (drop is null) return;
        try
        {
            drop.BackgroundColor = Surface;
            drop.TextColor = Text;
        }
        catch
        {
            // ignore
        }
        SoftNative.Apply(drop, ChipRadius);
    }

    public static void RefreshFromRhinoAppearance()
    {
        // Light Chronicle only. Matching Rhino's dark command prompt made SoftNative
        // + dark Surface read as a black hole on first open.
        IsLight = true;
    }

    public static void ApplyTo(Control root)
    {
        if (root is null) return;
        RefreshFromRhinoAppearance();
        ApplyToRecursive(root);
    }

    static void ApplyToRecursive(Control root)
    {
        if (root is EsiSoftCard or SoftChipButton)
        {
            // Soft controls paint their own chrome.
            if (root is Container softContainer)
            {
                foreach (var child in softContainer.Controls)
                    ApplyToRecursive(child);
            }
            return;
        }

        if (root is not Drawable)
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
            SoftNative.Apply(button, ChipRadius);
        }
        if (root is TextBox textBox)
            StyleField(textBox);
        if (root is GridView grid)
        {
            grid.BackgroundColor = Surface;
            grid.Border = BorderType.None;
            SoftNative.Apply(grid, ChipRadius);
        }
        if (root is DropDown drop)
            StyleDrop(drop);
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

    /// <summary>Legacy entry point; prefer SoftNative.Apply.</summary>
    public static void TryFillet(Control control, double radius = FilletRadius)
        => SoftNative.Apply(control, radius);
}
