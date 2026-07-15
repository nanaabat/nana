using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>Push a new Trace page on top (classic new sheet of trace paper).</summary>
[Guid("B8D4F2A3-9C5E-4F01-AD2B-3E4F50617283")]
public class OooTracePushCommand : Command
{
    public override string EnglishName => "OooTracePush";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        if (!TraceService.EnsureEnabled(out var gate))
        {
            RhinoApp.WriteLine($"OOO: {gate}");
            return Result.Nothing;
        }

        var plugin = OooRhinoPlugin.Instance;
        if (plugin.Client is null)
        {
            RhinoApp.WriteLine("OOO: client not ready.");
            return Result.Failure;
        }

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(session.ProjectId))
        {
            RhinoApp.WriteLine("OOO: run OooConnect first.");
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
            RhinoApp.WriteLine($"OOO TracePush: {error}");
            return Result.Failure;
        }

        RhinoApp.WriteLine(
            "OOO TracePush: new page on top. Pages below are dim.");
        return Result.Success;
    }
}
