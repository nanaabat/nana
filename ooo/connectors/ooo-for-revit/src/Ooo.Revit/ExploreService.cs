using System;
using Ooo.Client;
using Autodesk.Revit.DB;

namespace Ooo.Revit;

/// <summary>
/// ORWD explore sandbox for Revit (Cursor-for-geometry).
/// Same contract as Rhino: branch off main Now, Land rebuild stays off main tip.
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

    public static bool IsMain(string? timelineId) =>
        string.IsNullOrWhiteSpace(timelineId)
        || string.Equals(timelineId, "tl_main", StringComparison.OrdinalIgnoreCase);

    public static string NewExploreId() =>
        $"tl_explore_{DateTime.UtcNow:yyyyMMddHHmmssfff}";

    /// <summary>Fork explore from main head; Land at fork; main tip untouched.</summary>
    public static ExploreResult CreateFromCurrent(
        Document doc,
        DocumentSession session,
        OooHttpClient client,
        string? displayNameOverride = null)
    {
        if (!OooRevitFeature.ExploreEnabled)
            return ExploreResult.Fail(
                "Explore is off. Select Echo, ORWD, or a combo, then OooConnect.");

        if (string.IsNullOrEmpty(session.ProjectId))
            return ExploreResult.Fail("Not connected - run OooConnect.");

        string mainHead;
        try
        {
            var mainHist = client.GetHistoryAsync(session.ProjectId, "tl_main")
                .GetAwaiter().GetResult();
            mainHead = mainHist.TimelineHead ?? "";
        }
        catch (Exception ex)
        {
            return ExploreResult.Fail($"Could not read main timeline: {ex.Message}");
        }

        if (string.IsNullOrEmpty(mainHead))
            return ExploreResult.Fail("Main timeline has no head yet - model first, then New explore.");

        var exploreId = NewExploreId();
        var displayName = string.IsNullOrWhiteSpace(displayNameOverride)
            ? $"ORWD explore {DateTime.Now:HHmmss}"
            : displayNameOverride.Trim();

        session.MainHeadAtExplore = mainHead;
        session.TimelineId = exploreId;
        session.LandedRecordId = null;
        session.ViewingRecordId = null;

        var land = LandService.ApplySpatial(doc, session, mainHead, previewOnly: false);
        if (!land.Ok)
        {
            session.TimelineId = "tl_main";
            return ExploreResult.Fail(land.Error ?? "Could not land explore at fork point.");
        }

        session.TimelineHead = mainHead;
        return ExploreResult.Success(exploreId, displayName);
    }

    /// <summary>ORWD Cursor loop: stay on explore, or open one from main.</summary>
    public static ExploreResult EnsureExploreSandbox(
        Document doc,
        DocumentSession session,
        OooHttpClient client,
        string? suggestLabel = null)
    {
        if (!IsMain(session.TimelineId))
            return ExploreResult.Success(session.TimelineId, "explore");

        var name = string.IsNullOrWhiteSpace(suggestLabel)
            ? null
            : $"ORWD · {TruncateLabel(suggestLabel.Trim(), 40)}";
        return CreateFromCurrent(doc, session, client, name);
    }

    public static ExploreResult ReturnToMain(Document doc, DocumentSession session, OooHttpClient client)
    {
        if (string.IsNullOrEmpty(session.ProjectId))
            return ExploreResult.Fail("Not connected - run OooConnect.");

        if (IsMain(session.TimelineId))
            return ExploreResult.Fail("Already on main.");

        session.TimelineId = "tl_main";
        session.LandedRecordId = null;
        session.ViewingRecordId = null;

        string? head;
        try
        {
            var hist = client.GetHistoryAsync(session.ProjectId, "tl_main").GetAwaiter().GetResult();
            head = hist.TimelineHead;
        }
        catch (Exception ex)
        {
            return ExploreResult.Fail($"Could not read main: {ex.Message}");
        }

        if (string.IsNullOrEmpty(head))
            return ExploreResult.Fail("Main has no head.");

        var land = LandService.ApplySpatial(doc, session, head, previewOnly: false);
        if (!land.Ok)
            return ExploreResult.Fail(land.Error ?? "Return to main Land failed.");

        session.TimelineHead = head;
        session.MainHeadAtExplore = null;
        return ExploreResult.Success("tl_main", "main");
    }

    static string TruncateLabel(string label, int max)
    {
        if (label.Length <= max) return label;
        return label.Substring(0, Math.Max(1, max - 1)) + "…";
    }
}
