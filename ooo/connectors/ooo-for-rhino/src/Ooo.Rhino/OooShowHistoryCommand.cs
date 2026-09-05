using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;
using Rhino.UI;

namespace Ooo.Rhino;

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
