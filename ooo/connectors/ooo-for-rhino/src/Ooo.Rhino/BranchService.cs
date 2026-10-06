using System;
using Ooo.Client;
using Rhino;
using Rhino.Input;
using Rhino.Input.Custom;
// GetOption popup removed — StayOnMain / BranchMerge / BranchExplore are typed commands.

namespace Ooo.Rhino;

/// <summary>
/// Time Machine branching - parent-relative at every generation depth.
/// Human gate is typed commands (StayOnMain / BranchMerge / BranchExplore) — no auto GetOption popup.
/// Sticky PastEditBase is Land / preview-Land only - never ViewingRecordId alone.
/// </summary>
public static class BranchService
{
    /// <summary>Policy string for OooSelfTest — Time Machine is command-gated.</summary>
    public const string RuleNoAutoPopup =
        "Time Machine: no auto StayOnMain/BranchMerge/BranchExplore popup. "
        + "Travel to Seal/Moment, type StayOnMain | BranchMerge/Join | BranchExplore/MakeBranch, then edit. "
        + "Without an armed command, past edits append to Working tip.";

    public enum PastEditMode
    {
        None,
        /// <summary>Stay on active timeline - merge edit + replay its later records.</summary>
        MergeOnParent,
        /// <summary>New child - merge edit + replay parent timeline's later records.</summary>
        MergeOnBranch,
        /// <summary>New child - fork only; parent future untouched.</summary>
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

    /// <summary>
    /// Resolve the past-edit base: explicit Land / sticky PastEditBase only.
    /// Do not use ViewingRecordId - tip highlight lag after Seal must not open Time Machine.
    /// </summary>
    public static string? ResolvePastEditBase(DocumentSession session, string? timelineHead)
    {
        _ = timelineHead;
        if (!string.IsNullOrWhiteSpace(session.LandedRecordId))
            return session.LandedRecordId;
        if (!string.IsNullOrWhiteSpace(session.PastEditBaseRecordId))
            return session.PastEditBaseRecordId;
        return null;
    }

    public static bool IsEditingPast(DocumentSession session, OooHttpClient client)
    {
        // Session-local only on EndCommand (no GetHistory RTT for any Rhino geometry command).
        _ = client;
        if (string.IsNullOrWhiteSpace(session.ProjectId)) return false;

        // Canvas truth: Working physically at a past record (committed Land) is a past edit even
        // when every preview flag was cleared by a tip click / Clear (DocumentSession.CanvasTruthRule).
        if (!string.IsNullOrEmpty(session.WorkingRecordId)
            && !string.IsNullOrEmpty(session.TimelineHead)
            && !session.WorkingIsTip)
        {
            if (string.IsNullOrEmpty(session.LandedRecordId))
                session.LandedRecordId = session.WorkingRecordId;
            session.SetPastEditBase(session.WorkingRecordId!, session.LandedRecordLabel);
            return true;
        }

        // HARD LOCK: Time Machine only after explicit History/Seal preview Land.
        // Ordinary tip modeling after Seal must never prompt StayOnMain / Branch*.
        if (!session.HistoryPreviewActive)
        {
            if (!string.IsNullOrWhiteSpace(session.LandedRecordId)
                || !string.IsNullOrWhiteSpace(session.PastEditBaseRecordId))
            {
                session.LandedRecordId = null;
                session.LandedRecordLabel = null;
                session.ClearPastEditBase();
            }
            return false;
        }

        var head = session.TimelineHead;
        var landed = ResolvePastEditBase(session, head);
        if (string.IsNullOrEmpty(head) || string.IsNullOrEmpty(landed))
            return false;
        if (string.Equals(landed, head, StringComparison.Ordinal))
        {
            session.HistoryPreviewActive = false;
            session.LandedRecordId = null;
            session.LandedRecordLabel = null;
            session.ClearPastEditBase();
            return false;
        }
        return true;
    }

    /// <summary>Clear Time Machine sticky and resume Working tip (cancel / Seal / tip resume).</summary>
    public static void ClearPastEditSticky(DocumentSession session)
    {
        session.HistoryPreviewActive = false;
        session.LandedRecordId = null;
        session.LandedRecordLabel = null;
        session.PendingPastEditMode = null;
        session.ClearPastEditBase();
        // Viewing follows the geometry that is really on screen, not the tip label.
        var working = session.WorkingRecordIdOrHead;
        if (!string.IsNullOrEmpty(working))
            session.ViewingRecordId = working;
    }

    public static WriteTarget? ResolveWriteTarget(DocumentSession session, OooHttpClient client)
    {
        var activeTimeline = session.TimelineId;
        var head = session.TimelineHead;

        // Tip refresh only when sticky past-edit / preview - never on every tip append.
        var maybePast = session.HistoryPreviewActive
            || !string.IsNullOrWhiteSpace(session.LandedRecordId)
            || !string.IsNullOrWhiteSpace(session.PastEditBaseRecordId);
        if (maybePast)
        {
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

        var landed = ResolvePastEditBase(session, head);

        // Tip preview only: clear transient land state. Sticky past base stays until
        // recorded or user returns to tip via LandService.
        if (session.HistoryPreviewActive)
        {
            var previewAtPast = !string.IsNullOrEmpty(landed)
                && !string.IsNullOrEmpty(head)
                && !string.Equals(landed, head, StringComparison.Ordinal);

            if (!previewAtPast)
            {
                session.LandedRecordId = null;
                session.LandedRecordLabel = null;
                session.HistoryPreviewActive = false;
                session.ClearPastEditBase();
                landed = null;
            }
            else
            {
                // Re-pin Landed so cancel/retry still sees the base.
                session.LandedRecordId = landed;
                if (string.IsNullOrEmpty(session.LandedRecordLabel)
                    && !string.IsNullOrEmpty(session.PastEditBaseLabel))
                    session.LandedRecordLabel = session.PastEditBaseLabel;
                session.SetPastEditBase(landed!, session.LandedRecordLabel);
            }
        }

        var editingPast = !string.IsNullOrEmpty(head)
            && !string.IsNullOrEmpty(landed)
            && !string.Equals(landed, head, StringComparison.Ordinal);

        if (!editingPast)
            return new WriteTarget(
                activeTimeline, head ?? landed ?? string.Empty, PastEditMode.None, landed ?? "", null, activeTimeline);

        var forkLabel = session.LandedRecordLabel
            ?? session.PastEditBaseLabel
            ?? ShortRecordId(landed!);
        var parentHead = head ?? "";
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
            session.PendingPastEditMode = null;
            OooLog.Line($"OOO: recording from \"{forkLabel}\" on {parentLabel}.");
            return new WriteTarget(activeTimeline, landed!, PastEditMode.None, landed!, null, activeTimeline);
        }

        // Human gate: typed StayOnMain / BranchMerge / BranchExplore only — no auto popup.
        var choice = session.PendingPastEditMode;
        session.PendingPastEditMode = null;
        if (choice is null || choice == PastEditMode.None)
        {
            ClearPastEditSticky(session);
            OooLog.Line(
                $"OOO: edit from \"{forkLabel}\" → Working tip (Time Machine off). "
                + "To branch later: travel to a Seal/Moment, then StayOnMain / BranchMerge / BranchExplore / MakeBranch / Join, then edit.");
            return new WriteTarget(
                activeTimeline,
                head ?? landed ?? string.Empty,
                PastEditMode.None,
                "",
                null,
                activeTimeline);
        }

        switch (choice.Value)
        {
            case PastEditMode.MergeOnParent:
                OooLog.Line(
                    $"OOO: StayOnMain into {parentLabel} from \"{forkLabel}\" - replaying {laterCount} later record(s).");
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
                {
                    ClearPastEditSticky(session);
                    OooLog.Line(
                        "OOO: branch name cancelled - recording onto Working tip (no branch).");
                    return new WriteTarget(
                        activeTimeline,
                        head ?? landed ?? string.Empty,
                        PastEditMode.None,
                        "",
                        null,
                        activeTimeline);
                }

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
                    ? $"{gen} \"{displayName}\" - merge + replay {laterCount} later on {parentLabel}"
                    : $"{gen} \"{displayName}\" - explore from fork ({parentLabel} future untouched)";
                OooLog.Line($"OOO: new {verb}.");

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
            OooLog.Line("OOO: could not rename branch.");
            return false;
        }

        OooLog.Line($"OOO: branch renamed to \"{name}\".");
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
        if (string.IsNullOrEmpty(recordId)) return "-";
        return recordId.Length > 12 ? recordId.Substring(recordId.Length - 12) : recordId;
    }

    /// <summary>Command-line friendly vault id (…last 8), not the full proj_… ULID.</summary>
    public static string ShortVaultId(string? vaultId)
    {
        if (string.IsNullOrWhiteSpace(vaultId)) return "-";
        var id = vaultId.Trim();
        if (id.StartsWith("proj_", StringComparison.OrdinalIgnoreCase) && id.Length > 5)
            id = id.Substring(5);
        return id.Length > 8 ? "…" + id.Substring(id.Length - 8) : id;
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
        {
            if (CollabBranch.IsPersonalTimeline(timelineId))
                return CollabBranch.DisplayBranchName(timelineId) + $" · {gen}";
            return $"branch · {shortId} · {gen}";
        }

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

        if (CollabBranch.IsPersonalTimeline(timelineId))
            return CollabBranch.DisplayBranchName(timelineId);

        return BranchNaming.Suggest(entry?.ForkLabel, projectId, timelineId) ?? "branch";
    }
}
