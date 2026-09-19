using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>Bind this sheet to a vault (create or join). Type dc for the short alias.</summary>
[Guid("8A1B2C3D-4E5F-4012-9A3B-7C8D9E0F1A2B")]
public class OooConnectCommand : Command
{
    public override string EnglishName => "DoodConnect";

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
