using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;
using Rhino.Input;
using Rhino.Input.Custom;

namespace Ooo.Rhino;

/// <summary>Start / stop / change timed AutoSeal (Session seals).</summary>
[Guid("B7C4E2A1-9D80-4F3E-8A1B-5C6D7E8F9012")]
public class OooAutoSealCommand : Command
{
    public override string EnglishName => "AutoSeal";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) => Run(doc, mode);

    internal static Result Run(RhinoDoc doc, RunMode mode)
    {
        var go = new GetOption();
        go.SetCommandPrompt($"OOO AutoSeal ({AutoSealService.StatusLine()})");
        var optOn = go.AddOption("On");
        var optOff = go.AddOption("Off");
        var optInterval = go.AddOption("Interval");
        var optPrefix = go.AddOption("NamePrefix");
        var optStatus = go.AddOption("Status");
        var optNow = go.AddOption("SealNow");

        while (true)
        {
            var result = go.Get();
            if (result == GetResult.Cancel) return Result.Cancel;
            if (result != GetResult.Option) continue;

            var idx = go.Option().Index;
            if (idx == optStatus)
            {
                RhinoApp.WriteLine($"OOO: {AutoSealService.StatusLine()}");
                return Result.Success;
            }

            if (idx == optOff)
            {
                AutoSealService.Disable();
                HistoryPanelHost.RefreshAll();
                return Result.Success;
            }

            if (idx == optNow)
            {
                if (!AutoSealService.TryAutoSealNow(quiet: false, force: true))
                    RhinoApp.WriteLine("OOO: AutoSeal now skipped (no tip, already sealed, or not connected).");
                return Result.Success;
            }

            if (idx == optOn)
            {
                // Law 4.9: only explicit On starts the timer.
                var settings = AutoSealService.GetSettings();
                var minutes = PromptIntervalMinutes(settings.IntervalMinutes);
                if (minutes is null) return Result.Cancel;
                AutoSealService.Enable(minutes.Value, settings.NamePrefix);
                HistoryPanelHost.RefreshAll();
                return Result.Success;
            }

            if (idx == optInterval)
            {
                // Prefs only - must not turn AutoSeal on.
                var settings = AutoSealService.GetSettings();
                var minutes = PromptIntervalMinutes(settings.IntervalMinutes);
                if (minutes is null) return Result.Cancel;
                AutoSealService.SetIntervalMinutes(minutes.Value);
                if (!AutoSealService.IsEnabled)
                    RhinoApp.WriteLine(
                        "OOO: interval saved. AutoSeal is still off - pick On to start.");
                HistoryPanelHost.RefreshAll();
                return Result.Success;
            }

            if (idx == optPrefix)
            {
                var settings = AutoSealService.GetSettings();
                var prefix = PromptPrefix(settings.NamePrefix);
                if (prefix is null) return Result.Cancel;
                AutoSealService.SetNamePrefix(prefix);
                if (!AutoSealService.IsEnabled)
                    RhinoApp.WriteLine(
                        "OOO: name prefix saved. AutoSeal is still off - pick On to start.");
                HistoryPanelHost.RefreshAll();
                return Result.Success;
            }
        }
    }

    private static int? PromptIntervalMinutes(int current)
    {
        var go = new GetOption();
        go.SetCommandPrompt($"Interval (current {AutoSealService.FormatInterval(current)})");
        var m5 = go.AddOption("Minutes5");
        var m15 = go.AddOption("Minutes15");
        var m30 = go.AddOption("Minutes30");
        var h1 = go.AddOption("Hour1");
        var h2 = go.AddOption("Hours2");
        var h4 = go.AddOption("Hours4");
        var custom = go.AddOption("CustomMinutes");

        while (true)
        {
            var result = go.Get();
            if (result == GetResult.Cancel) return null;
            if (result != GetResult.Option) continue;
            var idx = go.Option().Index;
            if (idx == m5) return 5;
            if (idx == m15) return 15;
            if (idx == m30) return 30;
            if (idx == h1) return 60;
            if (idx == h2) return 120;
            if (idx == h4) return 240;
            if (idx == custom)
            {
                var gi = new GetInteger();
                gi.SetCommandPrompt("Minutes between auto-seals (1-10080)");
                gi.SetDefaultInteger(current);
                gi.SetLowerLimit(1, true);
                gi.SetUpperLimit(10080, true);
                var r = gi.Get();
                if (r == GetResult.Cancel) return null;
                if (r != GetResult.Number) return current;
                return AutoSealService.ClampMinutes(gi.Number());
            }
        }
    }

    private static string? PromptPrefix(string current)
    {
        var gs = new GetString();
        gs.SetCommandPrompt("AutoSeal name prefix");
        gs.SetDefaultString(current);
        gs.AcceptNothing(true);
        var r = gs.Get();
        if (r == GetResult.Cancel) return null;
        if (r == GetResult.Nothing) return current;
        var s = (gs.StringResult() ?? "").Trim();
        return s.Length == 0 ? current : s;
    }
}

[Guid("B7C4E2A1-9D80-4F3E-8A1B-5C6D7E8F9013")]
[CommandStyle(Style.Hidden)]
public class OooAutoSealLegacyCommand : Command
{
    public override string EnglishName => "OooAutoSeal";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode) =>
        OooAutoSealCommand.Run(doc, mode);
}
