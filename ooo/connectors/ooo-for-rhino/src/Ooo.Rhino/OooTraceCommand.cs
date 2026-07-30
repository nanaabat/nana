using System.Runtime.InteropServices;
using Ooo.Client;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>Trace pad status. Ensures a starter pad (underlay + working) when empty.</summary>
[Guid("A7C3E1F2-8B4D-4E90-9C1A-2D3E4F506172")]
public class OooTraceCommand : Command
{
    public override string EnglishName => "OooTrace";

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

        var stack = TraceService.EnsureStarterPad(plugin.Client, session, doc, out var error);
        if (stack == null)
        {
            RhinoApp.WriteLine($"OOO Trace: {error}");
            return Result.Failure;
        }

        RhinoApp.WriteLine(
            "OOO Trace: pad ready. OooTracePush = new sheet on top · "
            + "OooTraceFlip = turn pages · OooTraceCarry = promote dim page into focus. "
            + "Pages below stay dim until Carry.");
        return Result.Success;
    }
}
