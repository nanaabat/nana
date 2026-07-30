using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>
/// Carry forward: promote the dim page below focus into the focus page.
/// Phase A marks intent in Core; geometry bake ships Phase B.
/// </summary>
[Guid("D0F6B4C5-1E70-4123-CF4D-5061728394A5")]
public class OooTraceCarryCommand : Command
{
    public override string EnglishName => "OooTraceCarry";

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

        var stack = TraceService.CarryForward(plugin.Client, session, doc, null, out var error);
        if (stack == null)
        {
            RhinoApp.WriteLine($"OOO TraceCarry: {error}");
            return Result.Failure;
        }

        return Result.Success;
    }
}
