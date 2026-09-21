using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>Push a new Trace page on top (classic new sheet of trace paper).</summary>
[Guid("B8D4F2A3-9C5E-4F01-AD2B-3E4F50617283")]
[CommandStyle(Style.Hidden)]
public class OooTracePushCommand : Command
{
    public override string EnglishName => "OooTracePush";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        if (!TraceService.EnsureEnabled(out var gate))
        {
            OooLog.Line($"OOO: {gate}");
            return Result.Nothing;
        }

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            OooLog.Line("OOO: client not ready.");
            return Result.Failure;
        }

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            OooLog.Line("OOO: Connect (dc) first.");
            return Result.Nothing;
        }

        var stack = TraceService.Push(
            plugin.Client,
            session,
            doc,
            "Working",
            new Ooo.Client.TraceLookingSourceDto { Kind = "blank" },
            out var error);
        if (stack == null)
        {
            OooLog.Line($"OOO TracePush: {error}");
            return Result.Failure;
        }

        OooLog.Line(
            "OOO TracePush: new page on top. Pages below are dim.");
        return Result.Success;
    }
}
