using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;
using Rhino.Input;
using Rhino.Input.Custom;

namespace Ooo.Rhino;

/// <summary>Flip Trace focus (-1 older/dimmer side, +1 newer).</summary>
[Guid("C9E5A3B4-0D6F-4012-BE3C-4F5061728394")]
public class OooTraceFlipCommand : Command
{
    public override string EnglishName => "OooTraceFlip";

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

        var delta = -1;
        var go = new GetOption();
        go.SetCommandPrompt("Flip Trace pages");
        var older = go.AddOption("Older");
        var newer = go.AddOption("Newer");
        go.AcceptNothing(true);
        var res = go.Get();
        if (res == GetResult.Option)
        {
            var opt = go.Option();
            if (opt != null && opt.Index == newer)
                delta = 1;
            else
                delta = -1;
        }
        else if (res != GetResult.Nothing && res != GetResult.Option)
        {
            return Result.Cancel;
        }

        var stack = TraceService.Flip(plugin.Client, session, doc, delta, out var error);
        if (stack == null)
        {
            RhinoApp.WriteLine($"OOO TraceFlip: {error}");
            return Result.Failure;
        }

        RhinoApp.WriteLine(
            delta < 0
                ? "OOO TraceFlip: older page is focus. Pages below stay dim."
                : "OOO TraceFlip: newer page is focus.");
        return Result.Success;
    }
}
