using System;
using Ooo.Client;
using Rhino;
using Rhino.Commands;
using Rhino.Input;
using Rhino.Input.Custom;

namespace Ooo.Rhino;

/// <summary>
/// Time Machine branching — parent-relative at every generation depth.
/// </summary>
public static class BranchService
{
    public enum PastEditMode
    {
        None,
        /// <summary>Stay on active timeline — merge edit + replay its later records.</summary>
        MergeOnParent,
        /// <summary>New child — merge edit + replay parent timeline's later records.</summary>
        MergeOnBranch,
        /// <summary>New child — fork only; parent future untouched.</summary>
        ExploreBranch,
    }

    public sealed class WriteTarget
    {
        public WriteTarget(
            string timeline,
            string predecessor,
            PastEditMode mode,
            string forkRecordId,
            string? parentHeadBeforeEdit,
            string replaySourceTimeline)
        {
            Timeline = timeline;
            Predecessor = predecessor;
            Mode = mode;
            ForkRecordId = forkRecordId;
            ParentHeadBeforeEdit = parentHeadBeforeEdit;
            ReplaySourceTimeline = replaySourceTimeline;
        }

        public string Timeline { get; }
        public string Predecessor { get; }
        public PastEditMode Mode { get; }
        public string ForkRecordId { get; }
        public string? ParentHeadBeforeEdit { get; }
        public string ReplaySourceTimeline { get; }

        public bool SwitchesTimeline =>
            Mode is PastEditMode.MergeOnBranch or PastEditMode.ExploreBranch;

        public bool ReplaysParentFuture =>
            Mode is PastEditMode.MergeOnParent or PastEditMode.MergeOnBranch;

        public bool Branched => SwitchesTimeline;

        /// <summary>Legacy alias.</summary>
        public string? MainHeadBeforeEdit => ParentHeadBeforeEdit;
    }

    public static string NewBranchId() => $"tl_{DateTime.UtcNow:yyyyMMddHHmmssfff}";

    /// <summary>ORWD explore timeline id (tl_explore_*).</summary>
    public static string NewExploreId() =>
        $"tl_explore_{DateTime.UtcNow:yyyyMMddHHmmssfff}";

    /// <summary>Echo Knife child sheet timeline (tl_knife_*).</summary>
    public static string NewKnifeId() =>
        $"tl_knife_{DateTime.UtcNow:yyyyMMddHHmmssfff}";

    /// <summary>Interactive rename prompt used by explore create + Rename branch.</summary>
    public static string? PromptBranchNameInteractive(string suggested) =>
        PromptBranchName(suggested, allowCancel: true);

    public static WriteTarget? ResolveWriteTarget(DocumentSession session, OooHttpClient client)
    {
        var activeTimeline = session.TimelineId;
        var head = session.TimelineHead;
        var landed = session.LandedRecordId;

        // History scrub / Seal span preview is travel, not a write base. Solo Paste after
        // looking at an older moment must append on tip — not silent-fork concurrent_*.
        if (session.HistoryPreviewActive)
        {
            session.LandedRecordId = null;
            session.LandedRecordLabel = null;
            session.HistoryPreviewActive = false;
            landed = null;
            try
            {
                var tip = client.GetHistoryAsync(session.ProjectId!, activeTimeline)
                    .GetAwaiter().GetResult().TimelineHead;
                if (!string.IsNullOrWhiteSpace(tip))
                {
                    head = tip;
                    session.TimelineHead = tip;
                }
            }
            catch
            {
                // keep session head
            }
        }

        var editingPast = !string.IsNullOrEmpty(head)
            && !string.IsNullOrEmpty(landed)
            && !string.Equals(landed, head, StringComparison.Ordinal);

        if (!editingPast)
            return new WriteTarget(
                activeTimeline, head ?? landed ?? string.Empty, PastEditMode.None, landed ?? "", null, activeTimeline);

        var forkLabel = session.LandedRecordLabel ?? ShortRecordId(landed!);
        var parentHead = client.GetHistoryAsync(session.ProjectId!, activeTimeline).GetAwaiter().GetResult().TimelineHead ?? "";
        var laterCount = MergeReplayService.CountLaterOnTimeline(
            client, session.ProjectId!, activeTimeline, landed!, parentHead);
        var parentLabel = DisplayLabel(session.ProjectId!, activeTimeline);

        // Tip moved past landed but the walk found nothing: still past-edit. Never submit
        // with predecessor=landed while Core tip is ahead (that forces ADR-006 concurrent_*).
        if (laterCount == 0
            && !string.IsNullOrEmpty(parentHead)
            && !string.Equals(landed, parentHead, StringComparison.Ordinal))
        {
            laterCount = 1;
            if (string.IsNullOrEmpty(head) || string.Equals(head, landed, StringComparison.Ordinal))
                head = parentHead;
            session.TimelineHead = parentHead;
        }

        if (laterCount == 0)
        {
            RhinoApp.WriteLine($"OOO: recording from \"{forkLabel}\" on {parentLabel}.");
            return new WriteTarget(activeTimeline, landed!, PastEditMode.None, landed!, null, activeTimeline);
        }

        var choice = PromptPastEdit(forkLabel, laterCount, parentLabel);
        if (choice is null)
            return null;

        switch (choice.Value)
        {
            case PastEditMode.MergeOnParent:
                RhinoApp.WriteLine(
                    $"OOO: merging into {parentLabel} from \"{forkLabel}\" — replaying {laterCount} later record(s).");
                return new WriteTarget(
                    activeTimeline,
                    landed!,
                    PastEditMode.MergeOnParent,
                    landed!,
                    parentHead,
                    activeTimeline);

            case PastEditMode.MergeOnBranch:
            case PastEditMode.ExploreBranch:
            {
                var branch = NewBranchId();
                var suggested = BranchNaming.Suggest(forkLabel, session.ProjectId, branch);
                var displayName = PromptBranchName(suggested);
                if (displayName is null)
                    return null;

                if (!string.IsNullOrEmpty(session.ProjectId))
                {
                    var mode = choice.Value == PastEditMode.MergeOnBranch
                        ? "merge_on_branch"
                        : "explore";
                    BranchRegistry.Register(
                        session.ProjectId, branch, activeTimeline, landed!, forkLabel, displayName,
                        creationMode: mode, parentHeadAtFork: parentHead);
                }

                var gen = TimelineFamily.GenerationLabel(session.ProjectId!, branch);
                var verb = choice.Value == PastEditMode.MergeOnBranch
                    ? $"{gen} \"{displayName}\" — merge + replay {laterCount} later on {parentLabel}"
                    : $"{gen} \"{displayName}\" — explore from fork ({parentLabel} future untouched)";
                RhinoApp.WriteLine($"OOO: new {verb}.");

                session.TimelineId = branch;
                return new WriteTarget(
                    branch,
                    landed!,
                    choice.Value,
                    landed!,
                    parentHead,
                    activeTimeline);
            }

            default:
                return new WriteTarget(activeTimeline, head ?? landed ?? "", PastEditMode.None, landed!, null, activeTimeline);
        }
    }

    private static PastEditMode? PromptPastEdit(string forkLabel, int laterCount, string parentLabel)
    {
        var go = new GetOption();
        go.AcceptNothing(false);

        go.AddOption("StayOnParent");
        go.AddOption("StayOnMain");
        go.AddOption("BranchMerge");
        go.AddOption("BranchExplore");

        go.SetCommandPrompt(
            $"OOO Time Machine — \"{forkLabel}\" ({laterCount} later on {parentLabel}). "
            + "StayOnParent | BranchMerge | BranchExplore (Esc=cancel)");

        while (true)
        {
            var result = go.Get();
            if (result == GetResult.Cancel)
                return null;
            if (result != GetResult.Option)
                continue;

            switch (go.Option().EnglishName)
            {
                case "StayOnParent":
                case "StayOnMain":
                    return PastEditMode.MergeOnParent;
                case "BranchMerge": return PastEditMode.MergeOnBranch;
                case "BranchExplore": return PastEditMode.ExploreBranch;
            }
        }
    }

    public static bool TryRenameActiveBranch(DocumentSession session, bool interactive)
    {
        if (string.IsNullOrEmpty(session.ProjectId))
            return false;
        if (TimelineFamily.IsRoot(session.TimelineId))
            return false;

        var entry = BranchRegistry.TryGet(session.ProjectId, session.TimelineId);
        var current = entry?.DisplayName ?? BranchNaming.Suggest(entry?.ForkLabel, session.ProjectId, session.TimelineId);
        var name = interactive ? PromptBranchName(current, allowCancel: true) : current;
        if (name is null) return false;

        if (!BranchRegistry.TryRename(session.ProjectId, session.TimelineId, name))
        {
            RhinoApp.WriteLine("OOO: could not rename branch.");
            return false;
        }

        RhinoApp.WriteLine($"OOO: branch renamed to \"{name}\".");
        return true;
    }

    private static string? PromptBranchName(string suggested, bool allowCancel = false)
    {
        try
        {
            var gs = new GetString();
            gs.SetCommandPrompt($"Branch name (Enter = \"{suggested}\")");
            gs.SetDefaultString(suggested);
            gs.AcceptNothing(true);

            var result = gs.Get();
            if (result == GetResult.Cancel)
                return allowCancel ? null : suggested;
            if (result != GetResult.String && result != GetResult.Nothing)
                return suggested;

            return BranchNaming.Sanitize(gs.StringResult()) ?? suggested;
        }
        catch
        {
            return suggested;
        }
    }

    public static string ShortRecordId(string recordId)
    {
        if (string.IsNullOrEmpty(recordId)) return "—";
        return recordId.Length > 12 ? recordId.Substring(recordId.Length - 12) : recordId;
    }

    internal static string DisplayLabel(string projectId, string timelineId)
    {
        if (TimelineFamily.IsRoot(timelineId))
            return "main";

        var entry = BranchRegistry.TryGet(projectId, timelineId);
        var gen = TimelineFamily.GenerationLabel(projectId, timelineId);
        if (entry?.DisplayName is { Length: > 0 } name)
        {
            var fork = entry.ForkLabel ?? ShortRecordId(entry.ForkRecordId);
            return $"{name} · {gen} (from {fork})";
        }

        var shortId = timelineId.Replace("tl_", "");
        if (entry is null)
            return $"branch · {shortId} · {gen}";

        var forkOnly = entry.ForkLabel ?? ShortRecordId(entry.ForkRecordId);
        var auto = BranchNaming.Suggest(entry.ForkLabel, projectId, timelineId);
        return $"{auto} · {gen} (from {forkOnly})";
    }

    /// <summary>Short label for Esi time machine branch tabs (main | branch display name).</summary>
    internal static string ChronicleBranchLabel(string projectId, string timelineId)
    {
        if (TimelineFamily.IsRoot(timelineId))
            return "main";

        var entry = BranchRegistry.TryGet(projectId, timelineId);
        if (entry?.DisplayName is { Length: > 0 } name)
            return name;

        return BranchNaming.Suggest(entry?.ForkLabel, projectId, timelineId) ?? "branch";
    }
}
