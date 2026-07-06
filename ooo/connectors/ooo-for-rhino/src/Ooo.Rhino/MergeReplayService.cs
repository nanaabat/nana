using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Replays main-timeline records that came after a fork point onto a new edit chain (merge into future).
/// Spatial moves are <b>rebased</b> onto the fork-edited configuration so later operations compose
/// with the user's past edit instead of overwriting it with stale absolute poses from main.
/// </summary>
internal static class MergeReplayService
{
    internal static string ReplayParentFuture(
        OooHttpClient client,
        string projectId,
        string sourceTimeline,
        string forkRecordId,
        string parentHeadBeforeEdit,
        string chainHead,
        string targetTimeline,
        string actor,
        MergeReplayOptions? options = null)
    {
        options ??= MergeReplayOptions.ParentFuture(interactive: false);
        var sourceHist = client.GetHistoryAsync(projectId, sourceTimeline).GetAwaiter().GetResult();
        var futureIds = CollectFutureOnTimeline(
            client, projectId, sourceHist, forkRecordId, parentHeadBeforeEdit, sourceTimeline);
        if (futureIds.Count == 0)
            return chainHead;

        var pred = chainHead;
        var replayed = 0;
        var skipped = 0;

        foreach (var sourceId in futureIds)
        {
            try
            {
                var source = client.GetRecordAsync(projectId, sourceId).GetAwaiter().GetResult();
                var chainEntities = PullAlive(client, projectId, pred, targetTimeline);
                var payload = BuildRebasedReplay(
                    source, projectId, RecordBuilder.MintRecordId(), pred, targetTimeline, actor,
                    chainEntities, marriage: false, childDisplayName: null, options: options);
                var resp = client.SubmitRecordAsync(projectId, payload).GetAwaiter().GetResult();
                pred = resp.TimelineHead;
                replayed++;
            }
            catch (Exception ex)
            {
                skipped++;
                RhinoApp.WriteLine($"OOO merge replay: skipped {BranchService.ShortRecordId(sourceId)} — {ex.Message}");
            }
        }

        RhinoApp.WriteLine(
            $"OOO merge: replayed {replayed} later record(s) onto {BranchService.DisplayLabel(projectId, targetTimeline)}"
            + (skipped > 0 ? $" ({skipped} skipped)" : ""));
        return pred;
    }

    /// <summary>Backward-compatible wrapper — replays main timeline future.</summary>
    internal static string ReplayMainFuture(
        OooHttpClient client,
        string projectId,
        string forkRecordId,
        string mainHeadBeforeEdit,
        string chainHead,
        string targetTimeline,
        string actor) =>
        ReplayParentFuture(
            client, projectId, TimelineFamily.RootTimelineId, forkRecordId,
            mainHeadBeforeEdit, chainHead, targetTimeline, actor);

    internal static int CountLaterOnTimeline(
        OooHttpClient client,
        string projectId,
        string sourceTimeline,
        string forkRecordId,
        string timelineHead)
    {
        if (string.IsNullOrEmpty(forkRecordId) || string.IsNullOrEmpty(timelineHead)) return 0;
        if (string.Equals(forkRecordId, timelineHead, StringComparison.Ordinal)) return 0;
        var hist = client.GetHistoryAsync(projectId, sourceTimeline).GetAwaiter().GetResult();
        return CollectFutureOnTimeline(
            client, projectId, hist, forkRecordId, timelineHead, sourceTimeline).Count;
    }

    internal static int CountLaterOnMain(OooHttpClient client, string projectId, string forkRecordId, string mainHead) =>
        CountLaterOnTimeline(client, projectId, TimelineFamily.RootTimelineId, forkRecordId, mainHead);

    /// <summary>
    /// Records on <paramref name="sourceTimeline"/> strictly after <paramref name="forkId"/> through
    /// <paramref name="oldHead"/>, following the predecessor chain (not history panel order).
    /// After a fork edit the timeline head jumps to a side branch; abandoned main-line records are
    /// still reachable only by walking predecessors from the pre-edit head.
    /// </summary>
    private static List<string> CollectFutureOnTimeline(
        OooHttpClient client,
        string projectId,
        HistoryResponse hist,
        string forkId,
        string oldHead,
        string sourceTimeline)
    {
        if (string.IsNullOrEmpty(forkId) || string.IsNullOrEmpty(oldHead)
            || string.Equals(forkId, oldHead, StringComparison.Ordinal))
            return new List<string>();

        var onPath = CollectFutureOnPredecessorPath(client, projectId, forkId, oldHead, sourceTimeline);
        if (onPath.Count > 0)
            return onPath;

        // Child timeline GET is suffix-only — the fork row lives on the parent line.
        if (!TimelineFamily.IsRoot(sourceTimeline))
        {
            var list = new List<string>();
            foreach (var entry in hist.Entries)
            {
                if (!string.Equals(entry.TimelineId, sourceTimeline, StringComparison.Ordinal))
                    continue;

                list.Add(entry.RecordId);
                if (string.Equals(entry.RecordId, oldHead, StringComparison.Ordinal))
                    break;
            }

            return list;
        }

        return onPath;
    }

    private static List<string> CollectFutureOnPredecessorPath(
        OooHttpClient client,
        string projectId,
        string forkId,
        string oldHead,
        string sourceTimeline)
    {
        var reversed = new List<string>();
        var cursor = oldHead;
        var seen = new HashSet<string>(StringComparer.Ordinal);

        while (!string.IsNullOrEmpty(cursor) && !string.Equals(cursor, forkId, StringComparison.Ordinal))
        {
            if (!seen.Add(cursor))
                break;

            var rec = client.GetRecordAsync(projectId, cursor).GetAwaiter().GetResult();
            var timeline = rec.TryGetProperty("timeline_id", out var tlEl) ? tlEl.GetString() : "";
            if (string.Equals(timeline, sourceTimeline, StringComparison.Ordinal))
                reversed.Add(cursor);

            cursor = ResolveWalkPredecessor(rec, cursor);
        }

        reversed.Reverse();
        return reversed;
    }

    private static string? ResolveWalkPredecessor(JsonElement record, string recordId)
    {
        if (!record.TryGetProperty("predecessors", out var preds)
            || preds.ValueKind != JsonValueKind.Array)
            return null;

        foreach (var p in preds.EnumerateArray())
        {
            var id = p.GetString();
            if (!string.IsNullOrEmpty(id) && !string.Equals(id, recordId, StringComparison.Ordinal))
                return id;
        }

        return preds.GetArrayLength() > 0 ? preds[0].GetString() : null;
    }

    /// <summary>Branch-only records on a child line (after fork through head) — for marriage merge-back.</summary>
    internal static List<string> CollectBranchOnlyOnTimeline(
        OooHttpClient client,
        string projectId,
        HistoryResponse hist,
        string forkId,
        string childHead,
        string childTimeline) =>
        CollectFutureOnTimeline(client, projectId, hist, forkId, childHead, childTimeline);

    /// <summary>
    /// Replay every child-only moment onto a chosen ancestor (multi-hop causal walk when skipping generations).
    /// </summary>
    internal static string ReplayChildBranchOntoParent(
        OooHttpClient client,
        string projectId,
        string parentTimeline,
        string parentHead,
        string childTimeline,
        string forkRecordId,
        string actor,
        string childDisplayName,
        bool interactive = true)
    {
        var childHist = BranchHistory.LoadForDisplay(client, projectId, childTimeline);
        var childHead = childHist.TimelineHead ?? parentHead;
        var branchIds = CollectBranchOnlyOnTimeline(
            client, projectId, childHist, forkRecordId, childHead, childTimeline);
        if (branchIds.Count == 0)
            throw new InvalidOperationException("No branch-only records to merge.");

        var hops = BuildMarriageHops(projectId, childTimeline, parentTimeline);
        if (hops.Count == 0)
            throw new InvalidOperationException("Could not resolve marriage hop chain.");

        string chainHead = parentHead;
        var totalChild = 0;
        var totalFuture = 0;

        for (var i = 0; i < hops.Count; i++)
        {
            var hop = hops[i];
            var liveParentHead = client.GetHistoryAsync(projectId, hop.ParentTimeline).GetAwaiter().GetResult().TimelineHead;
            if (string.IsNullOrEmpty(liveParentHead))
                throw new InvalidOperationException($"Parent timeline {hop.ParentTimeline} has no head.");

            // Side-branch merge experiments on main leave the GET head on an abandoned fork chain.
            // Parent-future replay must walk the canonical trunk the caller captured at merge time.
            var parentFutureHead = string.Equals(hop.ParentTimeline, parentTimeline, StringComparison.Ordinal)
                ? parentHead
                : liveParentHead;

            var label = i == 0
                ? childDisplayName
                : BranchService.DisplayLabel(projectId, hop.ChildTimeline);

            var (childReplayed, futureReplayed, newHead) = ReplayMarriageHop(
                client, projectId, hop.ParentTimeline, parentFutureHead,
                hop.ChildTimeline, hop.ForkRecordId, actor, label, interactive,
                branchIds: i == 0 ? branchIds : null,
                quiet: hops.Count > 1,
                foldTipOnly: i > 0);

            chainHead = newHead;
            totalChild += childReplayed;
            totalFuture += futureReplayed;
        }

        if (hops.Count > 1)
        {
            RhinoApp.WriteLine(
                $"OOO marriage: {hops.Count}-hop fold — {totalChild} branch moment(s), "
                + $"{totalFuture} parent future(s) rebased onto "
                + $"{BranchService.DisplayLabel(projectId, parentTimeline)}");
        }

        return chainHead;
    }

    private sealed class MarriageHop
    {
        public MarriageHop(string childTimeline, string parentTimeline, string forkRecordId)
        {
            ChildTimeline = childTimeline;
            ParentTimeline = parentTimeline;
            ForkRecordId = forkRecordId;
        }

        public string ChildTimeline { get; }
        public string ParentTimeline { get; }
        public string ForkRecordId { get; }
    }

    private static List<MarriageHop> BuildMarriageHops(string projectId, string childTimeline, string targetTimeline)
    {
        var hops = new List<MarriageHop>();
        var current = childTimeline;
        while (!string.Equals(current, targetTimeline, StringComparison.Ordinal))
        {
            var parent = TimelineFamily.ParentTimelineId(projectId, current);
            if (parent is null)
                break;

            var entry = BranchRegistry.TryGet(projectId, current);
            var fork = entry?.ForkRecordId ?? "";
            if (string.IsNullOrEmpty(fork))
                throw new InvalidOperationException($"Missing fork for {current}.");

            hops.Add(new MarriageHop(current, parent, fork));
            current = parent;
        }

        return hops;
    }

    private static (int ChildReplayed, int FutureReplayed, string Head) ReplayMarriageHop(
        OooHttpClient client,
        string projectId,
        string parentTimeline,
        string parentHead,
        string childTimeline,
        string forkRecordId,
        string actor,
        string childDisplayName,
        bool interactive,
        IReadOnlyList<string>? branchIds,
        bool quiet = false,
        bool foldTipOnly = false)
    {
        if (branchIds is null && !foldTipOnly)
        {
            var childHist = BranchHistory.LoadForDisplay(client, projectId, childTimeline);
            var childHead = childHist.TimelineHead ?? parentHead;
            branchIds = CollectBranchOnlyOnTimeline(
                client, projectId, childHist, forkRecordId, childHead, childTimeline);
            if (branchIds.Count == 0)
                throw new InvalidOperationException($"No branch-only records on {childTimeline}.");
        }

        branchIds ??= Array.Empty<string>();
        branchIds = FilterNativeBranchMoments(client, projectId, branchIds);

        var branchEntry = BranchRegistry.TryGet(projectId, childTimeline);
        var creationMode = branchEntry?.CreationMode ?? "explore";
        var composeAtParentHead = string.Equals(creationMode, "explore", StringComparison.OrdinalIgnoreCase);
        var skipParentFuture = composeAtParentHead
            || string.Equals(creationMode, "merge_on_branch", StringComparison.OrdinalIgnoreCase);

        var parentHist = BranchHistory.LoadForDisplay(client, projectId, parentTimeline);
        var forkOnTarget = parentHist.Entries.Any(e =>
            string.Equals(e.RecordId, forkRecordId, StringComparison.Ordinal)
            && string.Equals(e.TimelineId, parentTimeline, StringComparison.Ordinal));

        var branchOptions = MergeReplayOptions.BranchWork(interactive);
        var futureOptions = MergeReplayOptions.ParentFuture(interactive);

        string chainHead;
        int childReplayed;
        int futureReplayed = 0;

        if (composeAtParentHead || !forkOnTarget)
        {
            chainHead = parentHead;
            childReplayed = ReplayRecordChain(
                client, projectId, parentTimeline, actor, branchIds, ref chainHead,
                marriage: true, childDisplayName, branchOptions);

            if (!quiet)
            {
                RhinoApp.WriteLine(
                    $"OOO marriage: folded {childReplayed} branch moment(s) from {childDisplayName} onto "
                    + $"{BranchService.DisplayLabel(projectId, parentTimeline)} head"
                    + (skipParentFuture ? " (parent future kept as-is)" : ""));
            }
        }
        else if (forkOnTarget)
        {
            chainHead = forkRecordId;
            if (foldTipOnly)
            {
                chainHead = FoldChildHeadOntoParentFork(
                    client, projectId, parentTimeline, forkRecordId, childTimeline, actor, childDisplayName);
                childReplayed = string.Equals(chainHead, forkRecordId, StringComparison.Ordinal) ? 0 : 1;
            }
            else
            {
                childReplayed = ReplayRecordChain(
                    client, projectId, parentTimeline, actor, branchIds, ref chainHead,
                    marriage: true, childDisplayName, branchOptions);
            }

            if (!skipParentFuture)
            {
                var parentLineHist = client.GetHistoryAsync(projectId, parentTimeline).GetAwaiter().GetResult();
                var futureIds = CollectFutureOnTimeline(
                    client, projectId, parentLineHist, forkRecordId, parentHead, parentTimeline);
                futureReplayed = futureIds.Count;
                if (futureReplayed > 0)
                {
                    chainHead = ReplayParentFuture(
                        client, projectId, parentTimeline, forkRecordId, parentHead, chainHead,
                        parentTimeline, actor, futureOptions);
                }
            }

            if (!quiet)
            {
                RhinoApp.WriteLine(
                    $"OOO marriage: folded {childReplayed} branch moment(s) from {childDisplayName} at fork"
                    + (skipParentFuture
                        ? $" onto {BranchService.DisplayLabel(projectId, parentTimeline)}"
                        : $", rebased {futureReplayed} parent future(s) onto "
                          + $"{BranchService.DisplayLabel(projectId, parentTimeline)}"));
            }
        }
        else
        {
            chainHead = parentHead;
            childReplayed = 0;
        }

        return (childReplayed, futureReplayed, chainHead);
    }

    /// <summary>Drop auto-replayed parent-future copies — only fold the modeler's branch edits.</summary>
    private static List<string> FilterNativeBranchMoments(
        OooHttpClient client,
        string projectId,
        IReadOnlyList<string> recordIds)
    {
        var kept = new List<string>(recordIds.Count);
        foreach (var id in recordIds)
        {
            try
            {
                var rec = client.GetRecordAsync(projectId, id).GetAwaiter().GetResult();
                if (rec.TryGetProperty("transaction", out var tx)
                    && tx.TryGetProperty("label", out var labelEl))
                {
                    var label = labelEl.GetString() ?? "";
                    if (label.StartsWith("[merged]", StringComparison.OrdinalIgnoreCase))
                        continue;
                }
            }
            catch
            {
                // keep if unreadable
            }

            kept.Add(id);
        }

        return kept;
    }

    private static int ReplayRecordChain(
        OooHttpClient client,
        string projectId,
        string timeline,
        string actor,
        IReadOnlyList<string> sourceIds,
        ref string chainHead,
        bool marriage,
        string? childDisplayName,
        MergeReplayOptions options)
    {
        var replayed = 0;
        var skipped = 0;
        foreach (var sourceId in sourceIds)
        {
            try
            {
                var source = client.GetRecordAsync(projectId, sourceId).GetAwaiter().GetResult();
                var chainEntities = PullAlive(client, projectId, chainHead, timeline);
                var payload = BuildRebasedReplay(
                    source, projectId, RecordBuilder.MintRecordId(), chainHead, timeline, actor,
                    chainEntities, marriage: marriage, childDisplayName: childDisplayName, options: options);
                chainHead = client.SubmitRecordAsync(projectId, payload).GetAwaiter().GetResult().TimelineHead;
                replayed++;
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("nothing to replay"))
            {
                skipped++;
                RhinoApp.WriteLine(
                    $"OOO marriage replay: skipped {BranchService.ShortRecordId(sourceId)} — {ex.Message}");
            }
        }

        if (skipped > 0 && replayed == 0 && sourceIds.Count > 0)
        {
            RhinoApp.WriteLine(
                $"OOO marriage replay: all {sourceIds.Count} moment(s) were no-ops — leaving chain at "
                + $"{BranchService.ShortRecordId(chainHead)}.");
        }

        return replayed;
    }

    /// <summary>
    /// Multi-hop hop 2+: diff child-head configuration vs parent fork pose and submit one fold record.
    /// </summary>
    private static string FoldChildHeadOntoParentFork(
        OooHttpClient client,
        string projectId,
        string parentTimeline,
        string forkRecordId,
        string childTimeline,
        string actor,
        string childDisplayName)
    {
        var childHead = client.GetHistoryAsync(projectId, childTimeline).GetAwaiter().GetResult().TimelineHead;
        if (string.IsNullOrEmpty(childHead))
            return forkRecordId;

        var forkDict = PullAlive(client, projectId, forkRecordId, parentTimeline);
        var childPull = client
            .PullConfigurationAsync(projectId, childHead, "rhino", childTimeline)
            .GetAwaiter()
            .GetResult();

        var merged = BranchLand.MergeInheritedState(
            forkDict.Values.ToArray(),
            childPull.Configuration.Entities);

        var moves = new List<RecordBuilder.SpatialMovePayload>();
        foreach (var entity in merged)
        {
            if (entity.Removed || string.IsNullOrEmpty(entity.NodeId)) continue;
            if (entity.Transform.Matrix is not { Length: 16 } newMatrix) continue;
            if (!forkDict.TryGetValue(entity.NodeId, out var forkEntity) || forkEntity.Removed)
                continue;
            if (forkEntity.Transform.Matrix is not { Length: 16 } oldMatrix) continue;
            if (TransformMatrix.Equals(oldMatrix, newMatrix, 1e-6)) continue;

            moves.Add(new RecordBuilder.SpatialMovePayload(entity.NodeId, oldMatrix, newMatrix));
        }

        if (moves.Count == 0)
            return forkRecordId;

        var label = $"[married] fold {childDisplayName} head";
        var payload = RecordBuilder.SpatialBatch(
            projectId,
            RecordBuilder.MintRecordId(),
            forkRecordId,
            moves,
            Array.Empty<RecordBuilder.SpatialCreatePayload>(),
            Array.Empty<string>(),
            Array.Empty<RecordBuilder.MaterialChangePayload>(),
            label,
            actor,
            timeline: parentTimeline);

        return client.SubmitRecordAsync(projectId, payload).GetAwaiter().GetResult().TimelineHead;
    }

    private static Dictionary<string, SpatialEntityDto> PullAlive(
        OooHttpClient client,
        string projectId,
        string atRecordId,
        string timeline)
    {
        var pull = client
            .PullConfigurationAsync(projectId, atRecordId, "rhino", timeline)
            .GetAwaiter()
            .GetResult();
        return pull.Configuration.Entities
            .Where(e => !e.Removed && !string.IsNullOrEmpty(e.NodeId))
            .ToDictionary(e => e.NodeId, StringComparer.Ordinal);
    }

    private static JsonElement BuildRebasedReplay(
        JsonElement source,
        string projectId,
        string newId,
        string predecessor,
        string timeline,
        string actor,
        Dictionary<string, SpatialEntityDto> chainEntities,
        bool marriage = false,
        string? childDisplayName = null,
        MergeReplayOptions? options = null)
    {
        options ??= marriage
            ? MergeReplayOptions.BranchWork(interactive: false)
            : MergeReplayOptions.ParentFuture(interactive: false);
        var label = marriage
            ? MarriageLabel(source, childDisplayName)
            : MergedLabel(source);
        var moves = new List<RecordBuilder.SpatialMovePayload>();
        var creates = new List<RecordBuilder.SpatialCreatePayload>();
        var removed = new List<string>();
        var materials = new List<RecordBuilder.MaterialChangePayload>();
        var modifies = new List<RecordBuilder.GeometryModifyPayload>();

        if (source.TryGetProperty("deltas", out var deltas))
        {
            JsonElement spatialSection = default;
            var hasSpatial = deltas.TryGetProperty("spatial", out spatialSection);

            if (hasSpatial && spatialSection.TryGetProperty("moved", out var moved))
            {
                foreach (var mv in moved.EnumerateArray())
                {
                    if (!mv.TryGetProperty("node_id", out var nodeEl)) continue;
                    var nodeId = nodeEl.GetString();
                    if (string.IsNullOrEmpty(nodeId)) continue;

                    var oldSource = ReadMatrix(mv, "old_transform");
                    var newSource = ReadMatrix(mv, "new_transform");
                    if (oldSource is null || newSource is null) continue;

                    if (!chainEntities.TryGetValue(nodeId, out var entity)
                        || entity.Transform.Matrix is not { Length: 16 } current)
                        continue;

                    // Parent-future replay: identity old_transform often means "pose unknown at capture" while
                    // the chain already holds the fork pose — rebase the record delta from that pose.
                    // Branch/marriage work: identity old means genesis-relative move — apply the record's
                    // spatial delta onto the chain's current pose (e.g. fork N1@5 + move→7 = 12, not 7).
                    var identityOld = TransformMatrix.Equals(oldSource, TransformMatrix.Identity(), 1e-9);
                    if (identityOld && options.ParentFutureReplay)
                        oldSource = current;

                    var rebasedNew = identityOld && !options.ParentFutureReplay
                        ? RebaseTransform(TransformMatrix.Identity(), newSource, current)
                        : RebaseTransform(oldSource, newSource, current);
                    if (TransformMatrix.Equals(current, rebasedNew, 1e-6))
                        continue;

                    moves.Add(new RecordBuilder.SpatialMovePayload(nodeId, current, rebasedNew));
                }
            }

            if (deltas.TryGetProperty("geometry", out var geometry))
            {
                if (geometry.TryGetProperty("created", out var created))
                {
                    foreach (var c in created.EnumerateArray())
                    {
                        var create = ParseCreate(c, hasSpatial ? spatialSection : default);
                        if (create is not null)
                            creates.Add(create);
                    }
                }

                if (geometry.TryGetProperty("removed", out var removedArr))
                {
                    foreach (var r in removedArr.EnumerateArray())
                    {
                        var nodeId = r.GetString();
                        if (!string.IsNullOrEmpty(nodeId))
                            removed.Add(nodeId);
                    }
                }

                if (geometry.TryGetProperty("modified", out var modified))
                {
                    foreach (var m in modified.EnumerateArray())
                    {
                        var mod = ParseModify(m);
                        if (mod is null) continue;
                        if (TryIncludeGeometryModify(mod, chainEntities, options, out var resolved))
                            modifies.Add(resolved);
                    }
                }
            }

            if (deltas.TryGetProperty("material", out var material)
                && material.TryGetProperty("modified", out var matMods))
            {
                foreach (var m in matMods.EnumerateArray())
                {
                    var change = ParseMaterial(m);
                    if (change is null) continue;
                    if (TryIncludeMaterialChange(change, chainEntities, options))
                        materials.Add(change);
                }
            }
        }

        if (moves.Count == 0 && creates.Count == 0 && removed.Count == 0
            && materials.Count == 0 && modifies.Count == 0)
            throw new InvalidOperationException("nothing to replay after rebase");

        return RecordBuilder.SpatialBatch(
            projectId,
            newId,
            predecessor,
            moves,
            creates,
            removed,
            materials,
            label,
            actor,
            timeline: timeline,
            geometryModifies: modifies);
    }

    private static bool TryIncludeGeometryModify(
        RecordBuilder.GeometryModifyPayload mod,
        Dictionary<string, SpatialEntityDto> chainEntities,
        MergeReplayOptions options,
        out RecordBuilder.GeometryModifyPayload resolved)
    {
        resolved = mod;
        if (!options.ParentFutureReplay)
            return true;

        if (!chainEntities.TryGetValue(mod.NodeId, out var entity))
            return false;

        var currentHash = entity.GeometryContentHash;
        var expectedOld = mod.OldRef.ContentHash;
        if (GeometryHashMatches(currentHash, expectedOld))
            return true;

        var choice = MergeConflictResolver.ResolveGeometry(
            mod.NodeId, currentHash, expectedOld, options.Interactive);

        return choice == MergeConflictChoice.KeepParent;
    }

    private static bool TryIncludeMaterialChange(
        RecordBuilder.MaterialChangePayload change,
        Dictionary<string, SpatialEntityDto> chainEntities,
        MergeReplayOptions options)
    {
        if (!options.ParentFutureReplay)
            return true;

        if (!chainEntities.TryGetValue(change.NodeId, out var entity))
            return false;

        if (AppearancePropertyMatches(entity.Appearance.Properties, change.Property, change.OldValueJson))
            return true;

        var choice = MergeConflictResolver.ResolveMaterial(
            change.NodeId, change.Property, options.Interactive);

        return choice == MergeConflictChoice.KeepParent;
    }

    private static bool GeometryHashMatches(string? current, string? expected) =>
        !string.IsNullOrEmpty(current)
        && !string.IsNullOrEmpty(expected)
        && string.Equals(current, expected, StringComparison.Ordinal);

    private static bool AppearancePropertyMatches(
        Dictionary<string, JsonElement> properties,
        string property,
        string oldValueJson)
    {
        if (!properties.TryGetValue(property, out var current))
            return oldValueJson == "null";

        return string.Equals(current.GetRawText(), oldValueJson, StringComparison.Ordinal);
    }

    /// <summary>Apply the source record's transform delta onto the current chain pose.</summary>
    internal static double[] RebaseTransform(double[] oldSource, double[] newSource, double[] current)
    {
        var oldXf = RhinoTransformUtil.FromMatrix(oldSource);
        var newXf = RhinoTransformUtil.FromMatrix(newSource);
        var curXf = RhinoTransformUtil.FromMatrix(current);

        if (!oldXf.TryGetInverse(out var invOld))
            return (double[])newSource.Clone();

        var delta = newXf * invOld;
        return RhinoTransformUtil.ToMatrix(delta * curXf);
    }

    private static string MergedLabel(JsonElement source)
    {
        if (!source.TryGetProperty("transaction", out var tx)
            || !tx.TryGetProperty("label", out var labelEl))
            return "[merged] replay";

        var label = labelEl.GetString() ?? "replay";
        return label.StartsWith("[merged]", StringComparison.OrdinalIgnoreCase)
            ? label
            : "[merged] " + label;
    }

    private static string MarriageLabel(JsonElement source, string? childDisplayName)
    {
        var baseLabel = "branch work";
        if (source.TryGetProperty("transaction", out var tx)
            && tx.TryGetProperty("label", out var labelEl))
            baseLabel = labelEl.GetString() ?? baseLabel;

        if (baseLabel.StartsWith("[married]", StringComparison.OrdinalIgnoreCase))
            return baseLabel;

        var suffix = string.IsNullOrWhiteSpace(childDisplayName) ? "" : $" ← {childDisplayName}";
        return "[married] " + baseLabel + suffix;
    }

    private static double[]? ReadMatrix(JsonElement parent, string property)
    {
        if (!parent.TryGetProperty(property, out var tx)
            || !tx.TryGetProperty("matrix", out var matrix)
            || matrix.ValueKind != JsonValueKind.Array)
            return null;

        var values = matrix.EnumerateArray().Select(e => e.GetDouble()).ToArray();
        return values.Length == 16 ? values : null;
    }

    private static RecordBuilder.SpatialCreatePayload? ParseCreate(JsonElement c, JsonElement spatialSection)
    {
        if (!c.TryGetProperty("node_id", out var nodeEl)) return null;
        var nodeId = nodeEl.GetString();
        if (string.IsNullOrEmpty(nodeId)) return null;

        var kind = c.TryGetProperty("kind", out var kindEl) ? kindEl.GetString() ?? "Object" : "Object";
        var cls = c.TryGetProperty("class", out var clsEl) ? clsEl.GetString() ?? "Solid" : "Solid";
        RecordBuilder.GeometryRefPayload? geometry = null;
        if (c.TryGetProperty("geometry", out var geo))
            geometry = ParseGeometryRef(geo);

        var matrix = TransformMatrix.Identity();
        if (spatialSection.ValueKind == JsonValueKind.Object
            && spatialSection.TryGetProperty("moved", out var moved))
        {
            foreach (var mv in moved.EnumerateArray())
            {
                if (!mv.TryGetProperty("node_id", out var n) || n.GetString() != nodeId) continue;
                matrix = ReadMatrix(mv, "new_transform") ?? matrix;
                break;
            }
        }

        return new RecordBuilder.SpatialCreatePayload(nodeId, kind, cls, matrix, geometry);
    }

    private static RecordBuilder.GeometryModifyPayload? ParseModify(JsonElement m)
    {
        if (!m.TryGetProperty("node_id", out var nodeEl)) return null;
        var nodeId = nodeEl.GetString();
        if (string.IsNullOrEmpty(nodeId)) return null;
        if (!m.TryGetProperty("old_ref", out var oldRef) || !m.TryGetProperty("new_ref", out var newRef))
            return null;

        var oldG = ParseGeometryRef(oldRef);
        var newG = ParseGeometryRef(newRef);
        if (oldG is null || newG is null) return null;
        return new RecordBuilder.GeometryModifyPayload(nodeId, oldG, newG);
    }

    private static RecordBuilder.MaterialChangePayload? ParseMaterial(JsonElement m)
    {
        if (!m.TryGetProperty("node_id", out var nodeEl)) return null;
        var nodeId = nodeEl.GetString();
        if (string.IsNullOrEmpty(nodeId)) return null;
        if (!m.TryGetProperty("property", out var propEl)) return null;
        var property = propEl.GetString();
        if (string.IsNullOrEmpty(property)) return null;

        var oldJson = m.TryGetProperty("old_value", out var oldV) ? oldV.GetRawText() : "null";
        var newJson = m.TryGetProperty("new_value", out var newV) ? newV.GetRawText() : "null";
        return new RecordBuilder.MaterialChangePayload(nodeId, property, oldJson, newJson);
    }

    private static RecordBuilder.GeometryRefPayload? ParseGeometryRef(JsonElement geo)
    {
        if (!geo.TryGetProperty("content_hash", out var hashEl)) return null;
        var hash = hashEl.GetString();
        if (string.IsNullOrEmpty(hash)) return null;

        var format = geo.TryGetProperty("format", out var fmt) ? fmt.GetString() ?? "rhino3dm" : "rhino3dm";
        var byteLength = geo.TryGetProperty("byte_length", out var len) ? len.GetInt64() : 0L;
        var precision = geo.TryGetProperty("precision", out var prec) ? prec.GetDouble() : 0.001;

        double[] min = [0, 0, 0];
        double[] max = [0, 0, 0];
        if (geo.TryGetProperty("bounds", out var bounds))
        {
            if (bounds.TryGetProperty("min", out var minArr))
                min = minArr.EnumerateArray().Select(e => e.GetDouble()).ToArray();
            if (bounds.TryGetProperty("max", out var maxArr))
                max = maxArr.EnumerateArray().Select(e => e.GetDouble()).ToArray();
        }

        return new RecordBuilder.GeometryRefPayload(hash, format, byteLength, min, max, precision);
    }
}
