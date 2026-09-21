using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>Remove session-test geometry and restore the vault after inspecting History.</summary>
[Guid("C3D4E5F6-A7B8-4901-C234-56789ABCDEF0")]
[CommandStyle(Style.Hidden)]
public class OooManualSessionCleanupCommand : Command
{
    public override string EnglishName => "OooManualSessionCleanup";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        return ManualSessionInspectHold.TryCleanup(doc) ? Result.Success : Result.Nothing;
    }
}
