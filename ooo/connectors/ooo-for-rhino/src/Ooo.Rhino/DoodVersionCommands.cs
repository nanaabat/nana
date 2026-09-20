using System;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using Rhino;
using Rhino.Commands;

namespace Ooo.Rhino;

/// <summary>Show installed Dood version. Alias: dv</summary>
[Guid("A217E3E9-2A38-4CE2-8A8B-F42097F179B4")]
public class DoodVersionCommand : Command
{
    public override string EnglishName => "DoodVersion";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        OooLog.Info(DoodUpdateService.PrintVersionLine());
        var probe = DoodUpdateService.ProbeAsync().GetAwaiter().GetResult();
        if (probe.UpdateAvailable)
        {
            OooLog.Info($"Update available: v{probe.RemoteVersion}. Type du (or DoodUpdate).");
            DoodUpdateService.SetBubble(
                probe.RemoteVersion,
                $"Dood v{probe.RemoteVersion} ready · click to update (du)");
        }
        else
        {
            OooLog.Info("Dood is up to date.");
            DoodUpdateService.ClearBubble();
        }
        return Result.Success;
    }
}

/// <summary>Check Esi / staged build for a newer Dood. Alias: dcU</summary>
[Guid("02A645D2-C13C-44E3-A99B-06A965DA9F74")]
public class DoodCheckUpdatesCommand : Command
{
    public override string EnglishName => "DoodCheckUpdates";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        OooLog.Info("Checking for Dood updates…");
        try
        {
            var probe = DoodUpdateService.ProbeAsync().GetAwaiter().GetResult();
            if (!probe.UpdateAvailable)
            {
                OooLog.Info($"Dood v{probe.LocalVersion} is current.");
                DoodUpdateService.ClearBubble();
                return Result.Success;
            }

            var src = probe.FromLocalStaging ? "local build" : "Esi";
            OooLog.Info($"Dood v{probe.RemoteVersion} available ({src}). Type du to install.");
            DoodUpdateService.SetBubble(
                probe.RemoteVersion,
                $"Dood v{probe.RemoteVersion} ready · click to update (du)");
            return Result.Success;
        }
        catch (Exception ex)
        {
            OooLog.Info($"Could not check updates: {ex.Message}");
            return Result.Failure;
        }
    }
}

/// <summary>Download / apply newer Dood without re-downloading Setup from Esi. Alias: du</summary>
[Guid("565FBBE1-4F1A-4435-B7FC-F2BCEE80CC13")]
public class DoodUpdateCommand : Command
{
    static EventHandler? _pendingExitIdle;

    public override string EnglishName => "DoodUpdate";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        OooLog.Info("Updating Dood…");
        try
        {
            var result = DoodUpdateService.UpdateAsync().GetAwaiter().GetResult();
            OooLog.Info(result.Message);
            if (result.Ok && result.NeedsRestart)
            {
                var quit = global::Rhino.UI.Dialogs.ShowMessage(
                    result.NeedsForcedExit
                        ? "Dood downloaded. Rhino must fully quit so files can be replaced.\n\n"
                          + "Click Yes, then confirm any Save prompts. "
                          + "If Rhino stays open, use File → Exit, wait 5 seconds, then reopen."
                        : "Dood update is ready. Close Rhino now so the new version can load?",
                    "Dood update",
                    global::Rhino.UI.ShowMessageButton.YesNo,
                    global::Rhino.UI.ShowMessageIcon.Question);
                if (quit == global::Rhino.UI.ShowMessageResult.Yes)
                    ScheduleRhinoExit();
            }
            return result.Ok ? Result.Success : Result.Failure;
        }
        catch (Exception ex)
        {
            OooLog.Info($"Update failed: {ex.Message}");
            return Result.Failure;
        }
    }

    /// <summary>
    /// Nested RunScript(_Exit) mid-command is ignored by Rhino. Exit on the next Idle
    /// after this command returns.
    /// </summary>
    static void ScheduleRhinoExit()
    {
        if (_pendingExitIdle != null)
            RhinoApp.Idle -= _pendingExitIdle;

        var attempts = 0;
        void OnIdle(object? sender, EventArgs e)
        {
            attempts++;
            if (attempts < 2)
                return; // let the command stack unwind

            RhinoApp.Idle -= OnIdle;
            _pendingExitIdle = null;
            try
            {
                // Bang cancels any active get; Exit then prompts for unsaved docs.
                RhinoApp.RunScript("!_Exit", false);
            }
            catch
            {
                // ignore
            }

            try
            {
                RhinoApp.Exit();
            }
            catch
            {
                OooLog.Info("Could not auto-close Rhino. Use File → Exit, then reopen.");
            }
        }

        _pendingExitIdle = OnIdle;
        RhinoApp.Idle += OnIdle;
    }
}
