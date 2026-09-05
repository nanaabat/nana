using System;
using System.Linq;
using System.Runtime.InteropServices;
using Ooo.Client;
using Rhino;
using Rhino.Commands;
using Rhino.Input;
using Rhino.Input.Custom;

namespace Ooo.Rhino;

/// <summary>
/// Pick which product model the plugin runs as: Echo, ORWD, Mist, Echo+ORWD, or All.
/// Selection is persisted to ~/.esi/host-model.json and gated by Esi entitlements.
/// </summary>
[Guid("A1B2C3D4-E5F6-4789-ABCD-112233445566")]
[CommandStyle(Style.Hidden)]
public class OooSelectHostModelCommand : Command
{
    public override string EnglishName => "OooSelectHostModel";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        var models = HostModelSelection.Models;
        if (models.Count == 0)
        {
            RhinoApp.WriteLine(
                "Dood: no models yet. Run OooConnect so Esi can load entitlements.");
            return Result.Nothing;
        }

        RhinoApp.WriteLine($"Dood active model: {HostModelSelection.ActiveModelId}");
        foreach (var m in models)
        {
            var mark = m.Entitled ? (m.Id == HostModelSelection.ActiveModelId ? "*" : " ") : "!";
            var limit = m.UsageLimit?.MonthlySuggestCalls is int n
                ? $" (suggest cap {n}/mo)"
                : "";
            var tag = string.IsNullOrWhiteSpace(m.Tag) ? "" : $"  {m.Tag}";
            RhinoApp.WriteLine($"  [{mark}] {m.Label}{tag}{limit}");
            RhinoApp.WriteLine($"         id={m.Id}");
            if (!string.IsNullOrWhiteSpace(m.Description))
                RhinoApp.WriteLine($"         {m.Description}");
        }

        if (mode != RunMode.Interactive)
            return Result.Success;

        var gs = new GetString();
        gs.SetCommandPrompt("Dood model id (echo | orwd | mist | inum | echo_orwd | all | ...)");
        gs.AcceptNothing(true);
        gs.SetDefaultString(HostModelSelection.ActiveModelId);
        var get = gs.Get();
        if (get == GetResult.Cancel)
            return Result.Cancel;
        if (get == GetResult.Nothing)
            return Result.Success;

        var id = gs.StringResult()?.Trim() ?? "";
        if (string.IsNullOrWhiteSpace(id))
            return Result.Nothing;

        if (!HostModelSelection.TrySelect(id, out var message))
        {
            RhinoApp.WriteLine($"Dood: {message}");
            return Result.Failure;
        }

        RhinoApp.WriteLine($"Dood: {message}");
        if (HostModelSelection.UsageLimit?.Note is { Length: > 0 } note)
            RhinoApp.WriteLine($"OOO usage: {note}");

        RhinoApp.WriteLine(
            $"OOO gates - Land/Echo: {OooRhinoFeature.LandEnabled}; "
            + $"ORWD: {OooRhinoFeature.ForwardEnabled}; Mist: {OooRhinoFeature.MistEnabled}; "
            + $"Trace: {OooRhinoFeature.TraceEnabled}");

        HistoryPanelHost.RefreshAll();
        return Result.Success;
    }
}
