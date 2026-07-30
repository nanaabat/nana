using System;
using System.Collections.Generic;
using System.Linq;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Land/pull timeline resolution — parent-relative at every generation depth.
/// </summary>
internal static class BranchLand
{
    internal static string ResolvePullTimeline(
        OooHttpClient client,
        DocumentSession session,
        string atRecordId)
    {
        if (string.IsNullOrEmpty(session.ProjectId))
            return session.TimelineId;

        if (TimelineFamily.IsRoot(session.TimelineId))
            return TimelineFamily.RootTimelineId;

        if (IsBranchLocalRecord(client, session, atRecordId))
            return session.TimelineId;

        return TimelineFamily.OwnerTimelineForRecord(
            client, session.ProjectId!, session.TimelineId, atRecordId);
    }

    internal static SpatialEntityDto[] EntitiesForLand(
        OooHttpClient client,
        DocumentSession session,
        string atRecordId,
        out string pullTimeline)
    {
        pullTimeline = ResolvePullTimeline(client, session, atRecordId);
        var vaultId = session.ProjectId!;

        // Seal→Seal hot path: Idle warm / prior Land already fetched this tip.
        if (LandPullCache.TryGet(vaultId, atRecordId, pullTimeline, out var cached)
            && cached.Length > 0)
        {
            return cached;
        }

        var pull = client
            .PullConfigurationAsync(vaultId, atRecordId, "rhino", pullTimeline)
            .GetAwaiter()
            .GetResult();

        var entities = pull.Configuration.Entities ?? Array.Empty<SpatialEntityDto>();
        if (!NeedsForkMerge(client, session, pullTimeline, atRecordId))
        {
            LandPullCache.Put(vaultId, atRecordId, pullTimeline, entities);
            return entities;
        }

        var forkId = ResolveForkRecordId(client, session.ProjectId!, session.TimelineId);
        if (string.IsNullOrEmpty(forkId))
        {
            RhinoApp.WriteLine("OOO Land WARN: could not resolve branch fork — branch replay may drop inherited objects.");
            LandPullCache.Put(vaultId, atRecordId, pullTimeline, entities);
            return entities;
        }

        try
        {
            var parentTimeline = TimelineFamily.ResolveForkPullTimeline(session.ProjectId!, session.TimelineId);
            var forkPull = client
                .PullConfigurationAsync(session.ProjectId!, forkId, "rhino", parentTimeline)
                .GetAwaiter()
                .GetResult();

            var branchAlive = CountAlive(entities);
            var forkAlive = CountAlive(forkPull.Configuration.Entities);
            var merged = MergeInheritedState(forkPull.Configuration.Entities, entities);
            var mergedAlive = CountAlive(merged);

            RhinoApp.WriteLine(
                $"OOO Land: branch state = {forkAlive} from [fork on {BranchService.DisplayLabel(session.ProjectId!, parentTimeline)}] "
                + $"+ {Math.Max(0, mergedAlive - forkAlive)} branch edit(s) ({mergedAlive} total)");

            LandPullCache.Put(vaultId, atRecordId, pullTimeline, merged);
            return merged;
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO Land: fork merge failed ({ex.Message}); using branch replay only.");
            LandPullCache.Put(vaultId, atRecordId, pullTimeline, entities);
            return entities;
        }
    }

    internal static bool NeedsForkMerge(
        OooHttpClient client,
        DocumentSession session,
        string pullTimeline,
        string atRecordId)
    {
        if (TimelineFamily.IsRoot(session.TimelineId))
            return false;
        if (!string.Equals(pullTimeline, session.TimelineId, StringComparison.Ordinal))
            return false;

        var forkId = ResolveForkRecordId(client, session.ProjectId!, session.TimelineId);
        return !string.IsNullOrEmpty(forkId)
               && !string.Equals(atRecordId, forkId, StringComparison.Ordinal);
    }

    internal static string? ResolveForkRecordId(
        OooHttpClient client,
        string projectId,
        string branchTimelineId)
    {
        var reg = BranchRegistry.TryGet(projectId, branchTimelineId);
        if (reg is not null && !string.IsNullOrEmpty(reg.ForkRecordId))
            return reg.ForkRecordId;

        try
        {
            var display = BranchHistory.LoadForDisplay(client, projectId, branchTimelineId);
            string? lastBeforeBranch = null;
            foreach (var entry in display.Entries)
            {
                if (string.Equals(entry.TimelineId, branchTimelineId, StringComparison.Ordinal))
                    return lastBeforeBranch;

                lastBeforeBranch = entry.RecordId;
            }
        }
        catch
        {
            // fall through
        }

        return null;
    }

    internal static bool IsBranchLocalRecord(
        OooHttpClient client,
        DocumentSession session,
        string atRecordId)
    {
        if (TimelineFamily.IsRoot(session.TimelineId))
            return false;

        try
        {
            var display = BranchHistory.LoadForDisplay(client, session.ProjectId!, session.TimelineId);
            var entry = display.Entries.FirstOrDefault(e =>
                string.Equals(e.RecordId, atRecordId, StringComparison.Ordinal));
            if (entry is null)
                return true;

            return string.Equals(entry.TimelineId, session.TimelineId, StringComparison.Ordinal);
        }
        catch
        {
            return true;
        }
    }

    internal static SpatialEntityDto[] MergeInheritedState(
        SpatialEntityDto[] forkEntities,
        SpatialEntityDto[] branchEntities)
    {
        var byNode = new Dictionary<string, SpatialEntityDto>(StringComparer.Ordinal);
        foreach (var entity in forkEntities)
        {
            if (entity.Removed) continue;
            byNode[entity.NodeId] = entity;
        }

        foreach (var entity in branchEntities)
        {
            if (entity.Removed)
                byNode.Remove(entity.NodeId);
            else
                byNode[entity.NodeId] = entity;
        }

        return byNode.Values.ToArray();
    }

    private static int CountAlive(SpatialEntityDto[] entities) =>
        entities.Count(e => !e.Removed);
}
