using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>Link this Rhino document to an OOO project (creates project if needed).</summary>
[Guid("8A1B2C3D-4E5F-4012-9A3B-7C8D9E0F1A2B")]
public class OooConnectCommand : Command
{
    public override string EnglishName => "Connect";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) =>
        ConnectService.Connect(doc, quiet: false);
}

[Guid("8A1B2C3D-4E5F-4012-9A3B-7C8D9E0F1A2C")]
[CommandStyle(Style.Hidden)]
public class OooConnectLegacyCommand : Command
{
    public override string EnglishName => "OooConnect";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) =>
        ConnectService.Connect(doc, quiet: false);
}
