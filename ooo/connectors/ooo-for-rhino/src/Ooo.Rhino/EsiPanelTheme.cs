using Eto.Drawing;
using Eto.Forms;

namespace Ooo.Rhino;

/// <summary>
/// Esi workspace dark tokens mirrored into Rhino Eto (see new/esi globals / workspace theme).
/// </summary>
internal static class EsiPanelTheme
{
    public static readonly Color Bg = Color.FromArgb(26, 26, 28);
    public static readonly Color Surface = Color.FromArgb(36, 36, 40);
    public static readonly Color Text = Color.FromArgb(228, 228, 231);
    public static readonly Color Muted = Color.FromArgb(161, 161, 170);
    public static readonly Color Accent = Color.FromArgb(244, 244, 245);
    public static readonly Color Border = Color.FromArgb(63, 63, 70);

    public static void ApplyTo(Control root)
    {
        if (root is null) return;
        TrySetBg(root, Bg);
        if (root is Container container)
        {
            foreach (var child in container.Controls)
                ApplyTo(child);
        }
        if (root is Label label)
        {
            if (label.TextColor == Colors.Gray || label.TextColor == Colors.DarkGray)
                label.TextColor = Muted;
            else if (label.TextColor == Colors.Black || label.TextColor == default)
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
