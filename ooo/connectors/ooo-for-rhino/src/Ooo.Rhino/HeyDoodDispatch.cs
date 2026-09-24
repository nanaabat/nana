using System;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Doud runs a named Dood command the same way a typed command runs: through
/// Rhino's script pipeline on the next Idle, never inside a modeling command.
/// Seal never Lands. Land only runs when the phrase said land.
/// </summary>
internal static class HeyDoodDispatch
{
    private static string? _pending;

    /// <summary>Command name for an action, or null when the action is not a host command.</summary>
    internal static string? ScriptFor(string action) => action switch
    {
        "connect" => "_DoodConnect",
        "disconnect" => "_DoodDisconnect",
        "seal" => "_DoodSeal",
        "land" => "_Land",
        "panel" => "_Dood",
        "version" => "_DoodVersion",
        _ => null,
    };

    public static void Queue(string action)
    {
        switch (action)
        {
            case "my-turn":
                HeyDoodTurn.MyTurn();
                return;
            case "your-turn":
                HeyDoodTurn.YourTurn();
                return;
        }

        var script = ScriptFor(action);
        if (script is null) return;
        _pending = script;
        RhinoApp.Idle -= RunPending;
        RhinoApp.Idle += RunPending;
    }

    private static void RunPending(object? sender, EventArgs e)
    {
        RhinoApp.Idle -= RunPending;
        var script = _pending;
        _pending = null;
        if (string.IsNullOrEmpty(script)) return;
        try
        {
            var ran = RhinoApp.RunScript(script, echo: true);
            if (!ran) OooLog.Line("Doud could not run " + script.TrimStart('_') + " right now. Finish the current command and say it again.");
        }
        catch (Exception ex)
        {
            OooLog.Debug("Doud dispatch failed: " + ex.Message);
        }
    }
}
