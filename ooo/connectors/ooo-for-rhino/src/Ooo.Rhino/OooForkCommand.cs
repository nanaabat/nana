using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;
using Rhino.UI;

namespace Ooo.Rhino;

/// <summary>Echo Fork: copy this vault's history into your own Esi vault.</summary>
[Guid("D3E4F5A6-B7C8-4901-DEF0-23456789ABCD")]
public class OooForkCommand : Command
{
    public override string EnglishName => "Fork";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) => Run(doc, mode);

    internal static Result Run(RhinoDoc doc, RunMode mode)
    {
        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            RhinoApp.WriteLine("OOO: run OooConnect first.");
            return Result.Nothing;
        }

        Panels.OpenPanel(HistoryPanel.PanelId);
        if (!HistoryPanelHost.RunFork(doc))
        {
            RhinoApp.WriteLine("OOO: open OOO History and use Fork, or connect first.");
            return Result.Nothing;
        }

        return Result.Success;
    }
}

/// <summary>Legacy alias for <see cref="OooForkCommand"/> (EnglishName Fork).</summary>
[Guid("D3E4F5A6-B7C8-4901-DEF0-23456789ABCE")]
[CommandStyle(Style.Hidden)]
public class OooForkLegacyCommand : Command
{
    public override string EnglishName => "OooFork";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) =>
        OooForkCommand.Run(doc, mode);
}
