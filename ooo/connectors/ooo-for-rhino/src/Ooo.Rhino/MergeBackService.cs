using System.Collections.Generic;
using System.Linq;
using Ooo.Client;
using Rhino;
using Rhino.Input;
using Rhino.Input.Custom;

namespace Ooo.Rhino;

/// <summary>
/// Marriage / merge-back — fold an isolated branch into a chosen ancestor (parent, grandparent, … main).
/// Replays branch-only records onto the target head with spatial rebase (MVP v1).
/// </summary>
public static class MergeBackService
{
    public sealed class Result
    {
        public bool Ok { get; set; }
        public string? Error { get; set; }
        public string? NewParentHead { get; set; }
        public string? ParentTimeline { get; set; }
        public int MomentsFolded { get; set; }
    }

    public static Result TryMergeIntoParent(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string? targetParentTimeline = null,
        bool interactive = true) =>
        TryMergeBack(doc, session, client, targetParentTimeline, interactive);

    public static Result TryMergeBack(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string? targetParentTimeline = null,
        bool interactive = true)
    {
        if (!OooRhinoFeature.LandEnabled)
            return Fail("Land is disabled — set OOO_MVP1B=1.");

        if (string.IsNullOrEmpty(session.ProjectId))
            return Fail("Not connected — run OooConnect.");

        if (MistCollabService.HasOpenLive(session))
            return Fail("Live session is open. Leave live (or Snap / Checkpoint), then marry. Marriage folds durable history, not the ephemeral canvas.");

        var childTimeline = session.TimelineId;
        if (TimelineFamily.IsRoot(childTimeline))
            return Fail("Cannot merge main — switch to a child branch first.");

        if (BranchRegistry.IsMerged(session.ProjectId, childTimeline))
            return Fail("This branch was already merged into a parent.");

        var ancestors = TimelineFamily.AncestorTimelines(session.ProjectId, childTimeline);
        if (ancestors.Count == 0)
            return Fail("No parent timeline to merge into.");

        string parentTimeline;
        if (!string.IsNullOrEmpty(targetParentTimeline))
        {
            if (!TimelineFamily.IsAncestor(session.ProjectId, childTimeline, targetParentTimeline))
                return Fail($"\"{BranchService.DisplayLabel(session.ProjectId, targetParentTimeline)}\" is not an ancestor of this branch.");
            parentTimeline = targetParentTimeline;
        }
        else if (ancestors.Count == 1)
        {
            parentTimeline = ancestors[0];
        }
        else if (interactive)
        {
            parentTimeline = PromptMergeParent(session.ProjectId, childTimeline, ancestors);
            if (parentTimeline is null)
                return Fail("Merge cancelled.");
        }
        else
        {
            parentTimeline = ancestors[0];
        }

        var entry = BranchRegistry.TryGet(session.ProjectId, childTimeline);
        var forkId = entry?.ForkRecordId;
        if (string.IsNullOrEmpty(forkId))
            return Fail("Could not resolve fork point for this branch.");

        var childHist = BranchHistory.LoadForDisplay(client, session.ProjectId, childTimeline);
        var branchOnly = BranchHistory.BranchOnlyCount(childHist, childTimeline, forkId);
        if (branchOnly == 0)
            return Fail("No work on this branch after the fork — nothing to merge.");

        var parentHead = client.GetHistoryAsync(session.ProjectId, parentTimeline).GetAwaiter().GetResult().TimelineHead;
        if (string.IsNullOrEmpty(parentHead))
            return Fail("Parent timeline has no head.");

        var childName = BranchService.DisplayLabel(session.ProjectId, childTimeline);
        var parentName = BranchService.DisplayLabel(session.ProjectId, parentTimeline);

        string newHead;
        try
        {
            newHead = MergeReplayService.ReplayChildBranchOntoParent(
                client,
                session.ProjectId,
                parentTimeline,
                parentHead,
                childTimeline,
                forkId,
                session.Actor ?? "rhino-user",
                childName,
                interactive);
        }
        catch (System.Exception ex)
        {
            return Fail(ex.Message);
        }

        BranchRegistry.MarkMerged(session.ProjectId, childTimeline, newHead);

        var wasKnife = session.IsKnifedChild;
        session.TimelineId = parentTimeline;
        session.TimelineHead = newHead;
        session.LandedRecordId = null;
        session.LandedRecordLabel = null;
        session.ViewingRecordId = newHead;
        session.HistoryPreviewActive = false;
        session.ClearKnifeSoftLink();

        // Drop prior Seal cache for this vault — Zip tip is a new married head.
        SealGeometryCache.InvalidateVault(session.ProjectId, doc);

        session.SuppressCapture = true;
        session.MaterialCaptureSuspended = true;
        try
        {
            // Zip = explicit travel (block-update feel): drawing shows the married tip
            // (child's last Seal / folded head).
            var land = LandService.ApplySpatial(
                doc, session, client, newHead, force: true, previewOnly: false);
            if (land.Ok)
                SealGeometryCache.PromoteFromViewport(doc, session, newHead);
            else
                GeometryLock.KeepUserGeometryAfterHistoryMove(doc, session, client, "Zip / marriage");

            MaterialCaptureService.SeedBaselinesFromRecord(
                session, client, session.ProjectId!, parentTimeline, newHead);

            EsiPlatformClient.EmitFireAndForget("zip.updated_to_seal", new System.Collections.Generic.Dictionary<string, object>
            {
                ["vault_id"] = session.ProjectId ?? "",
                ["record_id"] = newHead ?? "",
                ["was_knife"] = wasKnife,
                ["moments_folded"] = branchOnly,
            });
        }
        finally
        {
            session.SuppressCapture = false;
            session.MaterialCaptureSuspended = false;
        }

        // Drop soft-link fields from the child sheet anchor after Zip.
        if (wasKnife && !string.IsNullOrWhiteSpace(doc.Path))
        {
            try
            {
                SaveSyncService.PersistAnchor(doc, session, client, newHead);
            }
            catch
            {
                /* best-effort */
            }
        }

        RhinoApp.WriteLine(
            wasKnife
                ? $"OOO Zip: knifed sheet married into {parentName} — {branchOnly} moment(s), soft link cleared."
                : $"OOO: married \"{childName}\" into {parentName} — {branchOnly} moment(s), head "
                  + $"{BranchService.ShortRecordId(newHead)}");

        if (TimelineFamily.IsRoot(parentTimeline))
            MistCollabService.EmitMainTip(client, session, newHead, $"[married] {childName}");

        HistoryPanelHost.RefreshAll();

        EsiPlatformClient.SyncMomentFireAndForget(
            session.ProjectId!,
            newHead,
            parentTimeline,
            $"[married] {childName}",
            session.Actor,
            "OooMergeBranch",
            "main");
        PostRecordWorkService.Schedule(
            doc, session, client, newHead, $"[married] {childName}");

        return new Result
        {
            Ok = true,
            NewParentHead = newHead,
            ParentTimeline = parentTimeline,
            MomentsFolded = branchOnly,
        };
    }

    private static string? PromptMergeParent(
        string projectId,
        string childTimeline,
        IReadOnlyList<string> ancestors)
    {
        var childName = BranchService.DisplayLabel(projectId, childTimeline);
        RhinoApp.WriteLine($"OOO marriage — fold \"{childName}\" into which parent line?");

        var options = new List<(string Key, string Timeline)>();
        for (var i = 0; i < ancestors.Count; i++)
        {
            var label = BranchService.DisplayLabel(projectId, ancestors[i]);
            var key = $"Into{options.Count + 1}";
            options.Add((key, ancestors[i]));
            RhinoApp.WriteLine($"  {options.Count}) {label}");
        }

        var go = new GetOption();
        go.AcceptNothing(false);
        go.SetCommandPrompt("Choose parent line (Esc = cancel)");
        foreach (var (key, _) in options)
            go.AddOption(key);

        while (true)
        {
            var result = go.Get();
            if (result == GetResult.Cancel)
                return null;
            if (result != GetResult.Option)
                continue;

            var chosen = go.Option().EnglishName;
            var match = options.FirstOrDefault(o => string.Equals(o.Key, chosen, System.StringComparison.Ordinal));
            if (match.Timeline is not null)
                return match.Timeline;
        }
    }

    private static Result Fail(string error) => new() { Ok = false, Error = error };
}
