using System;
using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;
using Rhino.Input;
using Rhino.Input.Custom;

namespace Ooo.Rhino;

/// <summary>List or switch saved Esi host profiles (esi-test / tryesi).</summary>
[Guid("A9C3E1F0-4B2D-4E8A-9F11-7D6C5B4A3210")]
[CommandStyle(Style.Hidden)]
public class OooEsiHostCommand : Command
{
    public override string EnglishName => "OooEsiHost";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        var go = new GetOption();
        go.SetCommandPrompt("Esi host profile");
        var listOpt = go.AddOption("List");
        var testOpt = go.AddOption("EsiTest");
        var tryesiOpt = go.AddOption("Tryesi");
        go.AcceptNothing(true);

        var get = go.Get();
        if (get == GetResult.Cancel) return Result.Cancel;
        if (get == GetResult.Nothing || go.Option() is null || go.Option().Index == listOpt)
        {
            EsiHostSwitchService.PrintStatus();
            return Result.Success;
        }

        if (go.Option().Index == testOpt)
            return EsiHostSwitchService.Activate("esi-test");
        if (go.Option().Index == tryesiOpt)
            return EsiHostSwitchService.Activate("tryesi");

        EsiHostSwitchService.PrintStatus();
        return Result.Success;
    }
}
