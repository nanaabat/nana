using System;
using Eto.Drawing;
using Eto.Forms;
using Ooo.Client;
using Rhino;
using Rhino.Input;
using Rhino.Input.Custom;
using Rhino.UI;

namespace Ooo.Rhino;

/// <summary>
/// Time Machine branching - parent-relative at every generation depth.
/// Past-edit prompt is locked: sticky PastEditBase + modal dialog (GetOption from
/// EndCommand was vanishing).
/// </summary>
public static class BranchService
{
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
    /// Resolve the past-edit base: Landed tip, sticky PastEditBase, or Viewing when past tip.
    /// </summary>
    public static string? ResolvePastEditBase(DocumentSession session, string? timelineHead)
    {
        if (!string.IsNullOrWhiteSpace(session.LandedRecordId))
            return session.LandedRecordId;
        if (!string.IsNullOrWhiteSpace(session.PastEditBaseRecordId))
            return session.PastEditBaseRecordId;
        if (!string.IsNullOrWhiteSpace(session.ViewingRecordId)
            && !string.IsNullOrWhiteSpace(timelineHead)
            && !string.Equals(session.ViewingRecordId, timelineHead, StringComparison.Ordinal))
            return session.ViewingRecordId;
        return null;
    }

    public static bool IsEditingPast(DocumentSession session, OooHttpClient client)
    {
        // Session-local only on EndCommand (no GetHistory RTT for any Rhino geometry command).
        _ = client;
        if (string.IsNullOrWhiteSpace(session.ProjectId)) return false;
        var head = session.TimelineHead;
        var landed = ResolvePastEditBase(session, head);
        return !string.IsNullOrEmpty(head)
            && !string.IsNullOrEmpty(landed)
            && !string.Equals(landed, head, StringComparison.Ordinal);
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
            RhinoApp.WriteLine($"OOO: recording from \"{forkLabel}\" on {parentLabel}.");
            return new WriteTarget(activeTimeline, landed!, PastEditMode.None, landed!, null, activeTimeline);
        }

        RhinoApp.WriteLine(
            $"OOO Time Machine: edit from \"{forkLabel}\" ({laterCount} later on {parentLabel}). "
            + "Choose StayOnMain, BranchMerge, or BranchExplore.");

        var choice = PromptPastEdit(forkLabel, laterCount, parentLabel);
        if (choice is null)
        {
            // Keep sticky base - prompt must stay available on the next edit.
            session.LandedRecordId = landed;
            session.LandedRecordLabel = forkLabel;
            session.SetPastEditBase(landed!, forkLabel);
            session.HistoryPreviewActive = true;
            RhinoApp.WriteLine(
                "OOO: branch choice cancelled - past tip kept. Edit again for StayOnMain / BranchMerge / BranchExplore.");
            return null;
        }

        switch (choice.Value)
        {
            case PastEditMode.MergeOnParent:
                RhinoApp.WriteLine(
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
                    session.LandedRecordId = landed;
                    session.LandedRecordLabel = forkLabel;
                    session.SetPastEditBase(landed!, forkLabel);
                    session.HistoryPreviewActive = true;
                    RhinoApp.WriteLine("OOO: branch name cancelled - past tip kept. Edit again to retry.");
                    return null;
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

    /// <summary>
    /// Modal dialog first (does not vanish inside EndCommand). GetOption is fallback only.
    /// </summary>
    private static PastEditMode? PromptPastEdit(string forkLabel, int laterCount, string parentLabel)
    {
        try
        {
            return PromptPastEditDialog(forkLabel, laterCount, parentLabel);
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO: Time Machine dialog failed ({ex.Message}); using command-line options.");
            return PromptPastEditGetOption(forkLabel, laterCount, parentLabel);
        }
    }

    private static PastEditMode? PromptPastEditDialog(string forkLabel, int laterCount, string parentLabel)
    {
        PastEditMode? chosen = null;
        var dlg = new Dialog<PastEditMode?>
        {
            Title = "OOO Time Machine",
            Padding = new Padding(16),
            MinimumSize = new Size(420, 200),
            Resizable = false,
        };

        var msg = new Label
        {
            Text =
                $"You edited from \"{forkLabel}\" ({laterCount} later moment(s) on {parentLabel}).\n\n"
                + "Stay on this line, merge onto a branch, or explore without replaying the future?",
            Wrap = WrapMode.Word,
            Width = 380,
        };

        var stay = new Button { Text = "StayOnMain", Width = 120 };
        var merge = new Button { Text = "BranchMerge", Width = 120 };
        var explore = new Button { Text = "BranchExplore", Width = 120 };
        var cancel = new Button { Text = "Cancel", Width = 90 };

        stay.Click += (_, _) => dlg.Close(PastEditMode.MergeOnParent);
        merge.Click += (_, _) => dlg.Close(PastEditMode.MergeOnBranch);
        explore.Click += (_, _) => dlg.Close(PastEditMode.ExploreBranch);
        cancel.Click += (_, _) => dlg.Close(null);
        dlg.AbortButton = cancel;
        dlg.DefaultButton = stay;

        var buttons = new StackLayout
        {
            Orientation = Orientation.Horizontal,
            Spacing = 8,
            Items = { stay, merge, explore, cancel },
        };

        dlg.Content = new StackLayout
        {
            Orientation = Orientation.Vertical,
            Spacing = 14,
            Items = { msg, buttons },
        };

        chosen = dlg.ShowModal(RhinoEtoApp.MainWindow);
        return chosen;
    }

    private static PastEditMode? PromptPastEditGetOption(string forkLabel, int laterCount, string parentLabel)
    {
        var go = new GetOption();
        go.AcceptNothing(false);

        var optStayParent = go.AddOption("StayOnParent");
        var optStayMain = go.AddOption("StayOnMain");
        var optMerge = go.AddOption("BranchMerge");
        var optExplore = go.AddOption("BranchExplore");

        go.SetCommandPrompt(
            $"OOO Time Machine: \"{forkLabel}\" ({laterCount} later on {parentLabel}). "
            + "StayOnParent / StayOnMain | BranchMerge | BranchExplore (Esc=cancel)");

        while (true)
        {
            var result = go.Get();
            if (result == GetResult.Cancel)
                return null;
            if (result != GetResult.Option)
                continue;

            var idx = go.Option().Index;
            var name = go.Option().EnglishName ?? "";
            if (idx == optStayParent || idx == optStayMain
                || name.Equals("StayOnParent", StringComparison.OrdinalIgnoreCase)
                || name.Equals("StayOnMain", StringComparison.OrdinalIgnoreCase))
                return PastEditMode.MergeOnParent;
            if (idx == optMerge || name.Equals("BranchMerge", StringComparison.OrdinalIgnoreCase))
                return PastEditMode.MergeOnBranch;
            if (idx == optExplore || name.Equals("BranchExplore", StringComparison.OrdinalIgnoreCase))
                return PastEditMode.ExploreBranch;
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
