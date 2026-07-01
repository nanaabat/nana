using Rhino;
using Rhino.Input;
using Rhino.Input.Custom;

namespace Ooo.Rhino;

internal enum MergeConflictChoice
{
    KeepBranch,
    KeepParent,
    Skip,
}

/// <summary>Interactive resolution when branch disturbance and parent future disagree.</summary>
internal static class MergeConflictResolver
{
    internal static MergeConflictChoice ResolveGeometry(
        string nodeId,
        string? currentHash,
        string? expectedOldHash,
        bool interactive)
    {
        if (!interactive)
            return MergeConflictChoice.KeepBranch;

        RhinoApp.WriteLine(
            $"OOO marriage conflict — geometry on {ShortNode(nodeId)}: "
            + $"branch shape {ShortHash(currentHash)} vs parent expected {ShortHash(expectedOldHash)}.");

        return Prompt("Geometry", "BranchWins", "ParentWins", "SkipChange");
    }

    internal static MergeConflictChoice ResolveMaterial(
        string nodeId,
        string property,
        bool interactive)
    {
        if (!interactive)
            return MergeConflictChoice.KeepBranch;

        RhinoApp.WriteLine(
            $"OOO marriage conflict — appearance on {ShortNode(nodeId)}.{property}: "
            + "branch and parent future disagree.");

        return Prompt("Appearance", "BranchWins", "ParentWins", "SkipChange");
    }

    private static MergeConflictChoice Prompt(
        string kind,
        string branchOpt,
        string parentOpt,
        string skipOpt)
    {
        var go = new GetOption();
        go.AcceptNothing(false);
        go.SetCommandPrompt($"OOO {kind} conflict — BranchWins | ParentWins | SkipChange (Esc=BranchWins)");
        go.AddOption(branchOpt);
        go.AddOption(parentOpt);
        go.AddOption(skipOpt);

        while (true)
        {
            var result = go.Get();
            if (result == GetResult.Cancel)
                return MergeConflictChoice.KeepBranch;
            if (result != GetResult.Option)
                continue;

            return go.Option().EnglishName switch
            {
                var n when string.Equals(n, parentOpt, System.StringComparison.Ordinal) => MergeConflictChoice.KeepParent,
                var n when string.Equals(n, skipOpt, System.StringComparison.Ordinal) => MergeConflictChoice.Skip,
                _ => MergeConflictChoice.KeepBranch,
            };
        }
    }

    private static string ShortNode(string nodeId) =>
        nodeId.Length > 20 ? nodeId.Substring(nodeId.Length - 12) : nodeId;

    private static string ShortHash(string? hash) =>
        string.IsNullOrEmpty(hash) ? "—" : (hash.Length > 10 ? hash.Substring(0, 10) + "…" : hash);
}
