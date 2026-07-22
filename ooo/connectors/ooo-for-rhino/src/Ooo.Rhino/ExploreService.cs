using System;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// ORWD 2A — proactive explore branches from main Current (not past-edit prompt).
/// </summary>
public static class ExploreService
{
    public sealed class ExploreResult
    {
        public ExploreResult(bool ok, string? exploreTimelineId, string? displayName, string? error)
        {
            Ok = ok;
            ExploreTimelineId = exploreTimelineId;
            DisplayName = displayName;
            Error = error;
        }

        public bool Ok { get; }
        public string? ExploreTimelineId { get; }
        public string? DisplayName { get; }
        public string? Error { get; }

        public static ExploreResult Fail(string error) => new(false, null, null, error);
        public static ExploreResult Success(string timelineId, string displayName) =>
            new(true, timelineId, displayName, null);
    }

    /// <summary>
    /// Fork a new <c>tl_explore_*</c> timeline from main head. Doc lands at fork state; main untouched.
    /// </summary>
    public static ExploreResult CreateFromCurrent(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        bool interactiveName = true)
    {
        // Echo Memory (Land) can open explore branches; ORWD only adds CAD next-move suggest.
        if (!OooRhinoFeature.EchoBranchEnabled)
            return ExploreResult.Fail(
                "Echo History is off for this host model. Select Echo 1.5 Memory (or a combo with Echo), then OooConnect.");

        if (string.IsNullOrEmpty(session.ProjectId))
            return ExploreResult.Fail("Not connected — run OooConnect.");

        string mainHead;
        try
        {
            var mainHist = client.GetHistoryAsync(session.ProjectId, TimelineFamily.RootTimelineId)
                .GetAwaiter().GetResult();
            mainHead = mainHist.TimelineHead ?? "";
        }
        catch (Exception ex)
        {
            return ExploreResult.Fail($"Could not read main timeline: {ex.Message}");
        }

        if (string.IsNullOrEmpty(mainHead))
            return ExploreResult.Fail("Main timeline has no head yet — model first, then New explore.");

        var exploreId = BranchService.NewExploreId();
        var suggested = BranchNaming.SuggestExplore("Now", session.ProjectId, exploreId);
        var displayName = interactiveName
            ? BranchService.PromptBranchNameInteractive(suggested)
            : suggested;
        if (displayName is null)
            return ExploreResult.Fail("Explore cancelled.");

        BranchRegistry.Register(
            session.ProjectId,
            exploreId,
            TimelineFamily.RootTimelineId,
            mainHead,
            "Now",
            displayName,
            creationMode: BranchRegistry.KindExplore,
            parentHeadAtFork: mainHead,
            kind: BranchRegistry.KindExplore);

        return ActivateExplore(doc, session, client, exploreId, displayName, mainHead);
    }

    /// <summary>Switch to <c>tl_main</c> and land at main latest — explore branch unchanged on Core.</summary>
    public static ExploreResult ReturnToMain(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client)
    {
        if (string.IsNullOrEmpty(session.ProjectId))
            return ExploreResult.Fail("Not connected — run OooConnect.");

        if (TimelineFamily.IsRoot(session.TimelineId))
            return ExploreResult.Fail("Already on main.");

        session.TimelineId = TimelineFamily.RootTimelineId;
        session.LandedRecordId = null;
        session.LandedRecordLabel = null;
        session.ViewingRecordId = null;

        var result = LandService.ReturnToLatest(doc, session, client);
        if (!result.Ok)
            return ExploreResult.Fail(result.Error ?? "Return to main failed.");

        return ExploreResult.Success(TimelineFamily.RootTimelineId, "main");
    }

    internal static ExploreResult ActivateExplore(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string exploreId,
        string displayName,
        string forkRecordId)
    {
        // HARD LOCK: check tip BEFORE mutating TimelineHead (otherwise skip always wins).
        var alreadyAtFork = GeometryLock.ViewportAlreadyAtTip(session, forkRecordId);

        session.TimelineId = exploreId;
        session.TimelineHead = forkRecordId;
        session.LandedRecordId = null;
        session.LandedRecordLabel = null;
        session.ViewingRecordId = forkRecordId;
        session.HistoryPreviewActive = false;
        session.ClearPastEditBase();

        if (alreadyAtFork)
        {
            RhinoApp.WriteLine("OOO: New explore - geometry unchanged (hard lock).");
        }
        else
        {
            var land = LandService.ApplySpatial(
                doc, session, client, forkRecordId, force: true, previewOnly: false);
            if (!land.Ok)
                return ExploreResult.Fail(land.Error ?? "Could not land explore at fork point.");
        }

        RhinoApp.WriteLine(
            $"OOO Echo: explore \"{displayName}\" ({exploreId.Replace("tl_", "")}) - branched from main Now. "
            + "Edits record on explore. Zip or Merge ↑ marries back; Return to main does not merge.");

        return ExploreResult.Success(exploreId, displayName);
    }
}
