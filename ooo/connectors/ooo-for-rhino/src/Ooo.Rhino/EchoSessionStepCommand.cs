using System;
using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>
/// Nested modeling step for <see cref="OooManualSessionTestCommand"/>.
/// Name must NOT start with "Ooo" so <see cref="CaptureService"/> records creates/moves.
/// </summary>
[Guid("A1B2C3D4-E5F6-4789-A012-3456789ABCDE")]
public class EchoSessionStepCommand : Command
{
    public override string EnglishName => "EchoSessionStep";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        var action = EchoSessionStep.Action;
        EchoSessionStep.Action = null;
        if (action is null)
        {
            RhinoApp.WriteLine("EchoSessionStep: no pending action.");
            return Result.Failure;
        }

        try
        {
            return action(doc);
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"EchoSessionStep ERROR: {ex.Message}");
            return Result.Failure;
        }
    }
}

internal static class EchoSessionStep
{
    internal static Func<RhinoDoc, Result>? Action { get; set; }
}
