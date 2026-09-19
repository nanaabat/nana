using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

[Guid("C3D4E5F6-A7B8-9012-CDEF-345678901234")]
public class OooDisconnectCommand : Command
{
    public override string EnglishName => "DoodDisconnect";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) =>
        DisconnectService.Disconnect(doc, quiet: false);
}

[Guid("C3D4E5F6-A7B8-9012-CDEF-345678901235")]
[CommandStyle(Style.Hidden)]
public class OooDisconnectLegacyCommand : Command
{
    public override string EnglishName => "OooDisconnect";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) =>
        DisconnectService.Disconnect(doc, quiet: false);
}
