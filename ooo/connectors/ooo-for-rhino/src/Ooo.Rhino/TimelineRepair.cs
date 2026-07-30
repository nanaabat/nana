using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using Ooo.Client;
using Rhino;
using Rhino.DocObjects;

namespace Ooo.Rhino;

/// <summary>
/// Closes gaps between what OOO observed in the Rhino document and what the Core timeline replay knows.
/// Objects present at connect (or revived by Undo) may be tracked in-session before their birth is written
/// to the record log — this repairs that by backfilling creates and teaching Land to trust session memory.
/// </summary>
internal static class TimelineRepair
{
    /// <summary>
    /// Write geometry.created rows for tracked objects missing from Core at <paramref name="anchorRecordId"/>.
    /// Returns the new timeline head when a repair record was submitted; otherwise null.
    /// </summary>
    internal static string? SyncMissingCreatesToCore(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string anchorRecordId,
        string predecessor,
        IReadOnlyList<Guid>? onlyGuids = null,
        string label = "Project objects (baseline)")
    {
        if (string.IsNullOrEmpty(session.ProjectId)
            || string.IsNullOrEmpty(anchorRecordId)
            || string.IsNullOrEmpty(predecessor))
            return null;

        var projectId = session.ProjectId!;
        var alive = AliveNodesAt(client, session, projectId, anchorRecordId);
        var creates = new List<RecordBuilder.SpatialCreatePayload>();
        var repairedGuids = new List<Guid>();

        foreach (var guid in GuidsToConsider(session, onlyGuids))
        {
            if (!session.TryGetObject(guid, out var st) || string.IsNullOrEmpty(st.NodeId)) continue;
            if (alive.Contains(st.NodeId)) continue;

            var obj = doc.Objects.FindId(guid);
            if (obj is null || obj.IsDeleted || obj.Geometry is null) continue;

            var matrix = ObjectRegistry.ObservedLogicalMatrix(session, obj);
            var geometryRef = CaptureService.PersistGenesisGeometryForRepair(
                doc, session, client, projectId, obj, matrix);
            creates.Add(new RecordBuilder.SpatialCreatePayload(
                st.NodeId,
                KindFor(obj),
                GeometricClassFor(obj),
                matrix,
                geometryRef));
            repairedGuids.Add(guid);
        }

        if (creates.Count == 0) return null;

        var writeTimeline = TimelineFamily.IsRoot(session.TimelineId)
            || string.IsNullOrWhiteSpace(session.KnifeFromHostPath)
            ? TimelineFamily.RootTimelineId
            : session.TimelineId;
        var tip = IdRemapStore.ResolveRecord(projectId, predecessor);
        if (string.IsNullOrWhiteSpace(tip)
            || tip.StartsWith("rec_local_", StringComparison.Ordinal))
        {
            tip = ResolveCoreTip(client, projectId, writeTimeline) ?? predecessor;
        }

        var recordId = RecordBuilder.MintRecordId();
        var payload = RecordBuilder.SpatialBatch(
            projectId,
            recordId,
            tip!,
            Array.Empty<RecordBuilder.SpatialMovePayload>(),
            creates,
            Array.Empty<string>(),
            Array.Empty<RecordBuilder.MaterialChangePayload>(),
            label,
            session.Actor,
            timeline: writeTimeline);

        SubmitRecordResponse resp;
        try
        {
            resp = client.SubmitRecordAsync(projectId, payload).GetAwaiter().GetResult();
        }
        catch (HttpRequestException ex)
            when (ex.Message.IndexOf("409", StringComparison.Ordinal) >= 0
                  || ex.Message.IndexOf("Conflict", StringComparison.OrdinalIgnoreCase) >= 0)
        {
            // Stale / local-only predecessor: rebase once onto live Core tip (Solo stays on main).
            var freshTip = ResolveCoreTip(client, projectId, writeTimeline);
            if (string.IsNullOrWhiteSpace(freshTip)
                || string.Equals(freshTip, tip, StringComparison.Ordinal))
                throw;

            recordId = RecordBuilder.MintRecordId();
            payload = RecordBuilder.SpatialBatch(
                projectId,
                recordId,
                freshTip!,
                Array.Empty<RecordBuilder.SpatialMovePayload>(),
                creates,
                Array.Empty<string>(),
                Array.Empty<RecordBuilder.MaterialChangePayload>(),
                label,
                session.Actor,
                timeline: writeTimeline);
            resp = client.SubmitRecordAsync(projectId, payload).GetAwaiter().GetResult();
            RhinoApp.WriteLine(
                $"OOO: rebased baseline repair onto tip {BranchService.ShortRecordId(freshTip)}.");
        }

        if (resp.Concurrent && !string.IsNullOrWhiteSpace(resp.OriginalTimelineHead))
        {
            // Solo: never adopt tl_concurrent_*; retry once on original tip.
            var freshTip = resp.OriginalTimelineHead!;
            recordId = RecordBuilder.MintRecordId();
            payload = RecordBuilder.SpatialBatch(
                projectId,
                recordId,
                freshTip,
                Array.Empty<RecordBuilder.SpatialMovePayload>(),
                creates,
                Array.Empty<string>(),
                Array.Empty<RecordBuilder.MaterialChangePayload>(),
                label,
                session.Actor,
                timeline: writeTimeline);
            resp = client.SubmitRecordAsync(projectId, payload).GetAwaiter().GetResult();
            if (resp.Concurrent)
                throw new InvalidOperationException(
                    "baseline repair hit concurrent tip twice; skip and stay on main");
        }

        foreach (var guid in repairedGuids)
        {
            var obj = doc.Objects.FindId(guid);
            if (obj is null || obj.IsDeleted) continue;
            if (!session.TryGetObject(guid, out var st) || string.IsNullOrEmpty(st.NodeId)) continue;
            CaptureService.SeedGeometryShape(doc, session, client, obj, st.NodeId);
        }

        LearningJournal.RecordRepair(label, repairedGuids.Count);
        RhinoApp.WriteLine(
            $"OOO: learned {repairedGuids.Count} object(s) into history - {label} (head {resp.TimelineHead})");
        return resp.TimelineHead;
    }

    private static string? ResolveCoreTip(OooHttpClient client, string projectId, string timelineId)
    {
        try
        {
            var hist = client.GetHistoryAsync(projectId, timelineId).GetAwaiter().GetResult();
            return string.IsNullOrWhiteSpace(hist.TimelineHead) ? null : hist.TimelineHead;
        }
        catch
        {
            try
            {
                var project = client.GetProjectAsync(projectId).GetAwaiter().GetResult();
                return project.Timelines
                    .FirstOrDefault(t => string.Equals(t.Id, timelineId, StringComparison.Ordinal))
                    ?.Head
                    ?? project.Timelines.FirstOrDefault()?.Head;
            }
            catch
            {
                return null;
            }
        }
    }

    /// <summary>
    /// Pre-remove create repair used to PullConfiguration + sync-submit on EndCommand (Delete/Boolean lag).
    /// Journal order already preserves create-before-remove for normal capture; skip network here.
    /// </summary>
    internal static string EnsureCreatesBeforeRemove(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string head,
        IReadOnlyList<Guid> removedGuids)
    {
        _ = doc;
        _ = session;
        _ = client;
        _ = removedGuids;
        return head;
    }

    /// <summary>
    /// After Undo revives or creates objects, backfill any births Core still lacks (e.g. connect baseline gap).
    /// </summary>
    internal static void LearnFromUndo(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string? commandName,
        IReadOnlyList<Guid> revivedGuids,
        IReadOnlyList<Guid> createdGuids)
    {
        if (!IsUndoLike(commandName) && revivedGuids.Count == 0) return;

        var learn = new HashSet<Guid>();
        foreach (var id in revivedGuids.Concat(createdGuids))
            learn.Add(id);

        if (learn.Count == 0) return;

        var anchor = session.GenesisRecordId ?? session.TimelineHead;
        if (string.IsNullOrEmpty(anchor)) return;

        var projectId = session.ProjectId!;
        var aliveAtGenesis = AliveNodesAt(client, session, projectId, anchor);
        var needGenesis = new List<Guid>();
        foreach (var id in learn)
        {
            if (!session.TryGetObject(id, out var st) || string.IsNullOrEmpty(st.NodeId)) continue;
            if (aliveAtGenesis.Contains(st.NodeId)) continue;
            if (!session.TryGetFirstSeenRecord(id, out var firstSeen)
                || !string.Equals(firstSeen, anchor, StringComparison.Ordinal))
                continue;
            needGenesis.Add(id);
        }

        if (needGenesis.Count == 0) return;

        SyncMissingCreatesToCore(
            doc, session, client, anchor, anchor, needGenesis, "History repair (learned from Undo)");
    }

    /// <summary>Session backfill applies only at genesis — not at Trim/Land rows (would bleed old shapes).</summary>
    internal static bool ShouldEnrichFromSession(DocumentSession session, string atRecordId) =>
        !string.IsNullOrEmpty(session.GenesisRecordId)
        && string.Equals(atRecordId, session.GenesisRecordId, StringComparison.Ordinal);

    /// <summary>
    /// Session-tracked objects that should exist at <paramref name="atRecordId"/> but Core replay omitted.</summary>
    internal static void EnrichDesiredFromSession(
        RhinoDoc doc,
        DocumentSession session,
        string atRecordId,
        Dictionary<string, int> recordIndex,
        Dictionary<string, SpatialEntityDto> desired)
    {
        if (!recordIndex.TryGetValue(atRecordId, out var atIdx)) return;

        foreach (var guid in session.TrackedObjectIds)
        {
            if (!session.TryGetObject(guid, out var st) || string.IsNullOrEmpty(st.NodeId)) continue;
            if (desired.ContainsKey(st.NodeId)) continue;

            if (!session.TryGetFirstSeenRecord(guid, out var firstSeen)
                || !recordIndex.TryGetValue(firstSeen, out var firstIdx)
                || firstIdx > atIdx)
                continue;

            if (session.TryGetRemovedRecord(guid, out var removedAt)
                && recordIndex.TryGetValue(removedAt, out var remIdx)
                && remIdx <= atIdx)
                continue;

            if (!session.TryGetGenesisSnapshot(guid, out _)) continue;

            var obj = doc.Objects.FindId(guid);
            desired[st.NodeId] = new SpatialEntityDto
            {
                NodeId = st.NodeId,
                Kind = obj is not null ? KindFor(obj) : "Object",
                Transform = new TransformDto { Matrix = (double[])st.Matrix.Clone() },
                Removed = false,
                Appearance = new AppearanceDto(),
            };
        }
    }

    private static IEnumerable<Guid> GuidsToConsider(DocumentSession session, IReadOnlyList<Guid>? onlyGuids)
    {
        if (onlyGuids is { Count: > 0 }) return onlyGuids;
        return session.TrackedObjectIds;
    }

    private static HashSet<string> AliveNodesAt(
        OooHttpClient client, DocumentSession session, string projectId, string atRecordId)
    {
        try
        {
            var pullTimeline = BranchLand.ResolvePullTimeline(client, session, atRecordId);
            var pull = client.PullConfigurationAsync(
                    projectId, atRecordId, "rhino", pullTimeline)
                .GetAwaiter()
                .GetResult();
            return pull.Configuration.Entities
                .Where(e => !e.Removed && !string.IsNullOrEmpty(e.NodeId))
                .Select(e => e.NodeId)
                .ToHashSet(StringComparer.Ordinal);
        }
        catch
        {
            return new HashSet<string>(StringComparer.Ordinal);
        }
    }

    private static bool IsUndoLike(string? commandName) =>
        !string.IsNullOrWhiteSpace(commandName)
        && commandName.IndexOf("Undo", StringComparison.OrdinalIgnoreCase) >= 0;

    private static string KindFor(RhinoObject obj) => obj.ObjectType.ToString();

    private static string GeometricClassFor(RhinoObject obj) =>
        CaptureService.GeometricClassForObject(obj);
}
