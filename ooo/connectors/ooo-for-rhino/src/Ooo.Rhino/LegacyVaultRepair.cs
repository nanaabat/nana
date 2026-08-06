using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using Ooo.Client;
using Rhino;
using Rhino.DocObjects;

namespace Ooo.Rhino;

/// <summary>
/// Conservative repair for reconnect-era duplicate nodes. The open .3dm is authoritative for object
/// identity; Core nodes are removable only when they are unclaimed exact copies of stamped live objects.
/// </summary>
internal static class LegacyVaultRepair
{
    internal sealed class Plan
    {
        public string RecordId { get; set; } = "";
        public int DocumentObjects { get; set; }
        public int AliveCoreNodes { get; set; }
        public List<string> CandidateNodeIds { get; } = new();
        public List<string> Blockers { get; } = new();
        public bool CanApply => Blockers.Count == 0 && CandidateNodeIds.Count > 0;
    }

    internal sealed class Result
    {
        public bool Ok { get; init; }
        public string? RecordId { get; init; }
        public string? BackupPath { get; init; }
        public string? Error { get; init; }
        public int Removed { get; init; }
    }

    internal static Plan Analyze(RhinoDoc doc, DocumentSession session, PullConfigurationResponse pull)
    {
        var plan = new Plan
        {
            RecordId = pull.RecordId ?? pull.Configuration.RecordId ?? "",
            AliveCoreNodes = pull.Configuration.Entities.Count(e => !e.Removed),
        };

        if (!string.IsNullOrWhiteSpace(session.LandedRecordId)
            || session.HistoryPreviewActive)
        {
            plan.Blockers.Add("Return to latest before repairing; a historical preview/Land is active.");
        }
        if (!TimelineFamily.IsRoot(session.TimelineId))
            plan.Blockers.Add("Switch to the main timeline before repairing a vault.");

        var documentNodes = new Dictionary<string, RhinoObject>(StringComparer.Ordinal);
        var unstamped = 0;
        var duplicateStamps = new HashSet<string>(StringComparer.Ordinal);
        foreach (var obj in DurableDocumentObjects(doc, session))
        {
            plan.DocumentObjects++;
            var node = OooObjectIdentity.Read(obj);
            if (string.IsNullOrWhiteSpace(node))
            {
                unstamped++;
                continue;
            }

            if (documentNodes.ContainsKey(node!))
                duplicateStamps.Add(node!);
            else
                documentNodes.Add(node!, obj);
        }

        if (unstamped > 0)
            plan.Blockers.Add($"{unstamped} live Rhino object(s) have no unique OOO identity stamp.");
        if (duplicateStamps.Count > 0)
            plan.Blockers.Add($"{duplicateStamps.Count} OOO identity stamp(s) are used by multiple Rhino objects.");

        ClassifyCoreNodes(plan, documentNodes.Keys, pull.Configuration.Entities);
        return plan;
    }

    internal static Result Apply(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string projectId,
        Plan plan,
        PullConfigurationResponse pull)
    {
        if (!plan.CanApply)
            return new Result { Error = "The dry-run is blocked or has no safe duplicate candidates." };

        string backupPath;
        try
        {
            backupPath = WriteBackup(doc, projectId, session.TimelineId, plan, pull);
        }
        catch (Exception ex)
        {
            return new Result { Error = $"Could not write the mandatory backup: {ex.Message}" };
        }

        try
        {
            var response = SubmitRemoval(client, session, projectId, plan.RecordId, plan.CandidateNodeIds);
            if (response.Concurrent)
            {
                if (string.IsNullOrWhiteSpace(response.OriginalTimelineHead))
                    return new Result { Error = "Core changed during repair; no main tip was returned.", BackupPath = backupPath };

                var refreshed = Pull(client, session, projectId, response.OriginalTimelineHead!);
                var refreshedPlan = Analyze(doc, session, refreshed);
                if (!refreshedPlan.CanApply
                    || !refreshedPlan.CandidateNodeIds.SequenceEqual(plan.CandidateNodeIds, StringComparer.Ordinal))
                {
                    return new Result
                    {
                        Error = "Core changed during repair and the candidate set is no longer identical. Run Analyze again.",
                        BackupPath = backupPath,
                    };
                }

                response = SubmitRemoval(
                    client, session, projectId, response.OriginalTimelineHead!, refreshedPlan.CandidateNodeIds);
                if (response.Concurrent)
                    return new Result { Error = "Core changed twice during repair. Run Analyze again.", BackupPath = backupPath };
            }

            session.TimelineHead = response.TimelineHead;
            session.ViewingRecordId = response.TimelineHead;
            session.LandedRecordId = null;
            session.SyncedRecordId = response.TimelineHead;
            return new Result
            {
                Ok = true,
                RecordId = response.TimelineHead,
                BackupPath = backupPath,
                Removed = plan.CandidateNodeIds.Count,
            };
        }
        catch (Exception ex)
        {
            return new Result { Error = ex.Message, BackupPath = backupPath };
        }
    }

    internal static PullConfigurationResponse PullAtTip(
        OooHttpClient client, DocumentSession session, string projectId)
    {
        var tip = ResolveCoreTip(client, projectId, session.TimelineId)
            ?? IdRemapStore.ResolveRecord(projectId, session.TimelineHead ?? "");
        if (string.IsNullOrWhiteSpace(tip))
            throw new InvalidOperationException("Core has no synchronized tip to analyze yet. Save and Retry Sync first.");
        return Pull(client, session, projectId, tip);
    }

    internal static bool SelfTestAnalyzer()
    {
        var matrix = TransformMatrix.Identity();
        var keep = Entity("node_keep", "sha256:same", matrix);
        var ghost = Entity("node_ghost", "sha256:same", matrix);
        var legitimate = Entity("node_copy", "sha256:same", matrix);
        var moved = Entity("node_moved", "sha256:same", (double[])matrix.Clone());
        moved.Transform.Matrix[12] = 1;

        var duplicatePlan = new Plan();
        ClassifyCoreNodes(duplicatePlan, new[] { keep.NodeId }, new[] { keep, ghost });
        if (!duplicatePlan.CanApply
            || !duplicatePlan.CandidateNodeIds.SequenceEqual(new[] { ghost.NodeId }))
            return false;

        var legitimateCopyPlan = new Plan();
        ClassifyCoreNodes(
            legitimateCopyPlan,
            new[] { keep.NodeId, legitimate.NodeId },
            new[] { keep, legitimate });
        if (legitimateCopyPlan.CandidateNodeIds.Count != 0 || legitimateCopyPlan.Blockers.Count != 0)
            return false;

        var ambiguousPlan = new Plan();
        ClassifyCoreNodes(ambiguousPlan, new[] { keep.NodeId }, new[] { keep, moved });
        if (ambiguousPlan.CandidateNodeIds.Count != 0 || ambiguousPlan.Blockers.Count != 1)
            return false;

        var repairedPlan = new Plan();
        ClassifyCoreNodes(repairedPlan, new[] { keep.NodeId }, new[] { keep });
        return repairedPlan.CandidateNodeIds.Count == 0 && repairedPlan.Blockers.Count == 0;
    }

    private static void ClassifyCoreNodes(
        Plan plan,
        IEnumerable<string> claimedNodeIds,
        IEnumerable<SpatialEntityDto> entities)
    {
        var claimed = new HashSet<string>(claimedNodeIds, StringComparer.Ordinal);
        var alive = entities
            .Where(e => !e.Removed && !string.IsNullOrWhiteSpace(e.NodeId))
            .ToDictionary(e => e.NodeId, StringComparer.Ordinal);

        foreach (var node in claimed)
        {
            if (!alive.ContainsKey(node))
                plan.Blockers.Add($"Rhino identity {ShortNode(node)} is not alive at the Core tip.");
        }

        var claimedSignatures = new HashSet<string>(StringComparer.Ordinal);
        foreach (var node in claimed)
        {
            if (!alive.TryGetValue(node, out var entity)) continue;
            if (!TrySignature(entity, out var signature))
            {
                plan.Blockers.Add($"Core identity {ShortNode(node)} has incomplete geometry or pose data.");
                continue;
            }
            claimedSignatures.Add(signature);
        }

        var unmatched = 0;
        foreach (var entity in alive.Values)
        {
            if (claimed.Contains(entity.NodeId)) continue;
            if (TrySignature(entity, out var signature) && claimedSignatures.Contains(signature))
                plan.CandidateNodeIds.Add(entity.NodeId);
            else
                unmatched++;
        }

        if (unmatched > 0)
        {
            plan.Blockers.Add(
                $"{unmatched} alive Core node(s) are not represented by the open file and are not exact duplicates.");
        }

        plan.CandidateNodeIds.Sort(StringComparer.Ordinal);
    }

    private static IEnumerable<RhinoObject> DurableDocumentObjects(RhinoDoc doc, DocumentSession session)
    {
        foreach (var obj in doc.Objects.GetObjectList(ObjectType.AnyObject))
        {
            if (obj.IsDeleted || obj.Geometry is null || !CaptureService.IsDurableHistoryObject(obj)) continue;
            if (SealGeometryCache.IsCacheObject(obj) || session.IsTraceGhost(obj.Id)) continue;
            yield return obj;
        }
    }

    private static bool TrySignature(SpatialEntityDto entity, out string signature)
    {
        signature = "";
        var geometry = entity.Geometry?.Ref;
        var matrix = entity.Transform?.Matrix;
        if (geometry is null
            || string.IsNullOrWhiteSpace(geometry.ContentHash)
            || matrix is not { Length: 16 })
            return false;

        var sb = new StringBuilder();
        sb.Append(entity.Kind).Append('|')
            .Append(geometry.ContentHash).Append('|')
            .Append(geometry.Format).Append('|')
            .Append(geometry.ByteLength.ToString(CultureInfo.InvariantCulture));
        foreach (var value in matrix)
            sb.Append('|').Append(BitConverter.DoubleToInt64Bits(value).ToString("X16", CultureInfo.InvariantCulture));
        sb.Append('|').Append(entity.Appearance?.MaterialId ?? "");
        if (entity.Appearance?.Properties is { Count: > 0 } properties)
        {
            foreach (var pair in properties.OrderBy(p => p.Key, StringComparer.Ordinal))
                sb.Append('|').Append(pair.Key).Append('=').Append(pair.Value.GetRawText());
        }
        signature = sb.ToString();
        return true;
    }

    private static PullConfigurationResponse Pull(
        OooHttpClient client, DocumentSession session, string projectId, string recordId)
    {
        var timeline = BranchLand.ResolvePullTimeline(client, session, recordId);
        return client.PullConfigurationAsync(projectId, recordId, "rhino", timeline)
            .GetAwaiter().GetResult();
    }

    private static string? ResolveCoreTip(OooHttpClient client, string projectId, string timelineId)
    {
        try
        {
            var history = client.GetHistoryAsync(projectId, timelineId).GetAwaiter().GetResult();
            return history.TimelineHead;
        }
        catch (HttpRequestException)
        {
            return null;
        }
    }

    private static SubmitRecordResponse SubmitRemoval(
        OooHttpClient client,
        DocumentSession session,
        string projectId,
        string predecessor,
        IReadOnlyList<string> candidates)
    {
        var recordId = RecordBuilder.MintRecordId();
        var payload = RecordBuilder.SpatialBatch(
            projectId,
            recordId,
            predecessor,
            Array.Empty<RecordBuilder.SpatialMovePayload>(),
            Array.Empty<RecordBuilder.SpatialCreatePayload>(),
            candidates,
            Array.Empty<RecordBuilder.MaterialChangePayload>(),
            $"Vault repair ({candidates.Count} duplicate node(s))",
            session.Actor,
            timeline: TimelineFamily.RootTimelineId);
        return client.SubmitRecordAsync(projectId, payload).GetAwaiter().GetResult();
    }

    private static string WriteBackup(
        RhinoDoc doc,
        string projectId,
        string timelineId,
        Plan plan,
        PullConfigurationResponse pull)
    {
        if (string.IsNullOrWhiteSpace(doc.Path))
            throw new InvalidOperationException("Save the Rhino file before applying a vault repair.");
        var directory = Path.Combine(Path.GetDirectoryName(doc.Path)!, ".ooo", "repairs");
        Directory.CreateDirectory(directory);
        var path = Path.Combine(directory, $"vault-repair-{DateTime.UtcNow:yyyyMMdd-HHmmssfff}.json");
        var backup = new
        {
            schema_version = "ooo.rhino.vault-repair-backup.v1",
            created_at_utc = DateTime.UtcNow.ToString("O", CultureInfo.InvariantCulture),
            project_id = projectId,
            timeline_id = timelineId,
            source_record_id = plan.RecordId,
            candidate_node_ids = plan.CandidateNodeIds,
            pull_configuration = pull,
        };
        File.WriteAllText(path, JsonSerializer.Serialize(backup, new JsonSerializerOptions { WriteIndented = true }));
        return path;
    }

    private static SpatialEntityDto Entity(string nodeId, string hash, double[] matrix) => new()
    {
        NodeId = nodeId,
        Kind = "Brep",
        Geometry = new GeometrySourceDto
        {
            Type = "ref",
            Ref = new GeometryRefDto { ContentHash = hash, Format = "rhino3dm", ByteLength = 42 },
        },
        Transform = new TransformDto { Matrix = matrix },
        Appearance = new AppearanceDto(),
    };

    internal static string ShortNode(string nodeId) =>
        nodeId.Length <= 16 ? nodeId : nodeId.Substring(nodeId.Length - 12);
}
