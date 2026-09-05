using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;
using Rhino.UI;

namespace Ooo.Rhino;

/// <summary>
/// Open OOO History and focus the Seals/Moments Switcher (keyboard scrub).
/// Keys once focused: S Seals · M Moments · ↑↓ scrub · Enter travel.
/// </summary>
[Guid("6F2E9C1A-8B4D-4E7F-9A3C-1D5E8B0F2A6C")]
[CommandStyle(Style.Hidden)]
public class OooHistoryGoCommand : Command
{
    public override string EnglishName => "OooHistoryGo";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        Panels.OpenPanel(HistoryPanel.PanelId);
        if (!HistoryPanelHost.EnterSwitcher(doc))
        {
            RhinoApp.WriteLine("OOO: open History panel, then S/M · ↑↓ · Enter.");
            return Result.Nothing;
        }
        return Result.Success;
    }
}
