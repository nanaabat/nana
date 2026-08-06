using System;
using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;
using Rhino.Input;
using Rhino.Input.Custom;

namespace Ooo.Rhino;

/// <summary>Diagnose or safely remove reconnect-era duplicate nodes from the active vault.</summary>
[Guid("6C7F2031-92E4-4E90-AD6E-36C15147A298")]
public class OooRepairVaultCommand : Command
{
    public override string EnglishName => "OooRepairVault";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        var plugin = OooRhinoPlugin.Instance;
        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (plugin.Client is null || string.IsNullOrWhiteSpace(session.ProjectId))
        {
            RhinoApp.WriteLine("OOO: run OooConnect on the saved file before vault repair.");
            return Result.Nothing;
        }

        var apply = false;
        var options = new GetOption();
        options.SetCommandPrompt("OOO vault repair mode");
        options.AcceptNothing(true);
        var analyzeOption = options.AddOption("Analyze");
        var applyOption = options.AddOption("Apply");
        var optionResult = options.Get();
        if (optionResult == GetResult.Cancel) return Result.Cancel;
        if (optionResult == GetResult.Option)
        {
            if (options.Option().Index == applyOption) apply = true;
            else if (options.Option().Index != analyzeOption) return Result.Cancel;
        }

        try
        {
            var pull = LegacyVaultRepair.PullAtTip(plugin.Client, session, session.ProjectId!);
            var plan = LegacyVaultRepair.Analyze(doc, session, pull);
            PrintPlan(plan);

            if (!apply)
            {
                RhinoApp.WriteLine(
                    plan.CanApply
                        ? "OOO: dry-run only. Run OooRepairVault and choose Apply to back up and append the repair."
                        : "OOO: no repair was written.");
                return Result.Success;
            }

            if (!plan.CanApply)
            {
                RhinoApp.WriteLine("OOO: Apply refused because the dry-run is not unambiguous.");
                return Result.Failure;
            }

            var result = LegacyVaultRepair.Apply(
                doc, session, plugin.Client, session.ProjectId!, plan, pull);
            if (!result.Ok)
            {
                RhinoApp.WriteLine($"OOO: vault repair failed: {result.Error}");
                if (!string.IsNullOrWhiteSpace(result.BackupPath))
                    RhinoApp.WriteLine($"OOO: pre-repair backup retained -> {result.BackupPath}");
                return Result.Failure;
            }

            RhinoApp.WriteLine(
                $"OOO: vault repair removed {result.Removed} duplicate node(s) at {result.RecordId}.");
            RhinoApp.WriteLine($"OOO: pre-repair backup -> {result.BackupPath}");
            RhinoApp.WriteLine("OOO: run Analyze again; an idempotent repair reports 0 candidates.");
            HistoryPanelHost.RefreshAll();
            return Result.Success;
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO: vault repair failed: {ex.Message}");
            return Result.Failure;
        }
    }

    private static void PrintPlan(LegacyVaultRepair.Plan plan)
    {
        RhinoApp.WriteLine("OOO vault repair dry-run");
        RhinoApp.WriteLine($"  Source record: {plan.RecordId}");
        RhinoApp.WriteLine($"  Live Rhino objects: {plan.DocumentObjects}");
        RhinoApp.WriteLine($"  Alive Core nodes: {plan.AliveCoreNodes}");
        RhinoApp.WriteLine($"  Safe duplicate candidates: {plan.CandidateNodeIds.Count}");
        foreach (var node in plan.CandidateNodeIds)
            RhinoApp.WriteLine($"    remove {LegacyVaultRepair.ShortNode(node)}");
        foreach (var blocker in plan.Blockers)
            RhinoApp.WriteLine($"  BLOCKED: {blocker}");
    }
}
