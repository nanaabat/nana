using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;
using Rhino.UI;

namespace Ooo.Rhino;

/// <summary>Open the Dood panel. Rhino restores it on launch; this brings it back if closed.</summary>
[Guid("9B2C3D4E-5F60-4123-AB4C-8D9E0F1A2B3D")]
public class DoodCommand : Command
{
    public override string EnglishName => "Dood";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        Panels.OpenPanel(HistoryPanel.PanelId);
        return Result.Success;
    }
}

[Guid("9B2C3D4E-5F60-4123-AB4C-8D9E0F1A2B3C")]
[CommandStyle(Style.Hidden)]
public class OooShowHistoryCommand : Command
{
    public override string EnglishName => "OooShowHistory";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        Panels.OpenPanel(HistoryPanel.PanelId);
        return Result.Success;
    }
}
