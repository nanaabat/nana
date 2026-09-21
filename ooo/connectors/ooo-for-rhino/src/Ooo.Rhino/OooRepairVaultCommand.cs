using System;
using System.Runtime.InteropServices;
using Rhino;
using Rhino.Commands;
using Rhino.Input;
using Rhino.Input.Custom;

namespace Ooo.Rhino;

/// <summary>Diagnose or safely remove reconnect-era duplicate nodes from the active vault.</summary>
[Guid("6C7F2031-92E4-4E90-AD6E-36C15147A298")]
[CommandStyle(Style.Hidden)]
public class OooRepairVaultCommand : Command
{
    public override string EnglishName => "OooRepairVault";

    protected override Result RunCommand(RhinoDoc doc, RunMode mode)
    {
        var plugin = OooRhinoPlugin.Instance;
        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (plugin.Client is null || string.IsNullOrWhiteSpace(session.ProjectId))
        {
            OooLog.Line("OOO: Connect (dc) on the saved file before vault repair.");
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
                OooLog.Line(
                    plan.CanApply
                        ? "OOO: dry-run only. Run OooRepairVault and choose Apply to back up and append the repair."
                        : "OOO: no repair was written.");
                return Result.Success;
            }

            if (!plan.CanApply)
            {
                OooLog.Line("OOO: Apply refused because the dry-run is not unambiguous.");
                return Result.Failure;
            }

            var result = LegacyVaultRepair.Apply(
                doc, session, plugin.Client, session.ProjectId!, plan, pull);
            if (!result.Ok)
            {
                OooLog.Line($"OOO: vault repair failed: {result.Error}");
                if (!string.IsNullOrWhiteSpace(result.BackupPath))
                    OooLog.Line($"OOO: pre-repair backup retained -> {result.BackupPath}");
                return Result.Failure;
            }

            OooLog.Line(
                $"OOO: vault repair removed {result.Removed} duplicate node(s) at {result.RecordId}.");
            OooLog.Line($"OOO: pre-repair backup -> {result.BackupPath}");
            OooLog.Line("OOO: run Analyze again; an idempotent repair reports 0 candidates.");
            HistoryPanelHost.RefreshAll();
            return Result.Success;
        }
        catch (Exception ex)
        {
            OooLog.Line($"OOO: vault repair failed: {ex.Message}");
            return Result.Failure;
        }
    }

    private static void PrintPlan(LegacyVaultRepair.Plan plan)
    {
        OooLog.Line("OOO vault repair dry-run");
        OooLog.Line($"  Source record: {plan.RecordId}");
        OooLog.Line($"  Live Rhino objects: {plan.DocumentObjects}");
        OooLog.Line($"  Alive Core nodes: {plan.AliveCoreNodes}");
        OooLog.Line($"  Safe duplicate candidates: {plan.CandidateNodeIds.Count}");
        foreach (var node in plan.CandidateNodeIds)
            OooLog.Line($"    remove {LegacyVaultRepair.ShortNode(node)}");
        foreach (var blocker in plan.Blockers)
            OooLog.Line($"  BLOCKED: {blocker}");
    }
}
