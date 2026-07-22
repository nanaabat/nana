using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Nodes;
using Ooo.Client;
using Rhino;
using Rhino.FileIO;

namespace Ooo.Rhino;

/// <summary>
/// Echo ForkPackage + Open Exact (ADR-016): clone Core vault tip into a child vault,
/// then Esi fork with host tip artifact so the child is never hollow.
/// </summary>
internal static class ForkPackageService
{
    internal sealed class TipPackage
    {
        public string TipRecordId { get; set; } = "";
        public string TipArtifactHash { get; set; } = "";
        public long TipByteLength { get; set; }
        public List<string> HistoryRecordIds { get; } = new();
        public List<string> PoolHashes { get; } = new();
        public string ParentVaultId { get; set; } = "";
        public string ChildVaultId { get; set; } = "";
    }

    internal sealed class CloneResult
    {
        public bool Ok { get; set; }
        public string? Error { get; set; }
        public TipPackage? Package { get; set; }
    }

    /// <summary>
    /// Export current sheet tip as a content-hashed .3dm, clone parent Core history + pool
    /// into a new child vault id, and return the host package for Esi fork.
    /// </summary>
    public static CloneResult PrepareOpenExactFork(
        RhinoDoc doc,
        OooHttpClient client,
        DocumentSession session,
        string tipRecordId,
        string? tipCutoffInclusive = null)
    {
        if (string.IsNullOrWhiteSpace(session.ProjectId))
            return new CloneResult { Error = "Connect first (OooConnect)." };
        if (string.IsNullOrWhiteSpace(tipRecordId))
            return new CloneResult { Error = "No tip record to package." };

        var parentVaultId = session.ProjectId!;
        var cutoff = string.IsNullOrWhiteSpace(tipCutoffInclusive) ? tipRecordId : tipCutoffInclusive!;

        // HARD LOCK: Fork at tip packages the current canvas. Only Land when packaging a past tip.
        var land = GeometryLock.LandUnlessAlreadyAtTip(
            doc, session, client, tipRecordId, reason: "Fork package");
        if (!land.Ok)
            return new CloneResult { Error = $"Could not Land tip for Fork: {land.Error}" };

        byte[] tipBytes;
        try
        {
            tipBytes = ExportDocBytes(doc);
        }
        catch (Exception ex)
        {
            return new CloneResult { Error = $"Could not export tip .3dm: {ex.Message}" };
        }

        if (tipBytes.Length == 0)
            return new CloneResult { Error = "Tip export was empty (never hollow)." };

        var (tipHash, _) = OooHttpClient.PoolAddress(tipBytes);

        HistoryResponse history;
        try
        {
            history = client.GetHistoryAsync(parentVaultId, session.TimelineId).GetAwaiter().GetResult();
        }
        catch (Exception ex)
        {
            return new CloneResult { Error = $"Could not read History: {ex.Message}" };
        }

        var entries = history.Entries ?? Array.Empty<HistoryEntry>();
        var slice = SliceToTip(entries, cutoff);
        if (slice.Count == 0)
            return new CloneResult { Error = "History slice empty at tip (never hollow)." };

        string childVaultId;
        try
        {
            var created = client.CreateProjectAsync(
                    $"fork-of-{parentVaultId}",
                    projectId: null)
                .GetAwaiter().GetResult();
            childVaultId = created.ProjectId;
        }
        catch (Exception ex)
        {
            return new CloneResult { Error = $"Could not create child Core vault: {ex.Message}" };
        }

        if (string.IsNullOrWhiteSpace(childVaultId))
            return new CloneResult { Error = "Core returned empty child vault id." };

        var poolHashes = new HashSet<string>(StringComparer.Ordinal);
        var recordIds = new List<string>();

        try
        {
            // Tip .3dm into child pool first (Open Exact artifact).
            client.PoolPutAsync(childVaultId, tipBytes).GetAwaiter().GetResult();
            poolHashes.Add(tipHash);

            foreach (var entry in slice)
            {
                var record = client.GetRecordAsync(parentVaultId, entry.RecordId).GetAwaiter().GetResult();
                CollectPoolHashes(record, poolHashes);

                foreach (var hash in poolHashes.ToList())
                {
                    if (client.PoolHasAsync(childVaultId, hash).GetAwaiter().GetResult())
                        continue;
                    byte[] bytes;
                    try
                    {
                        bytes = client.PoolGetAsync(parentVaultId, hash).GetAwaiter().GetResult();
                    }
                    catch
                    {
                        continue;
                    }
                    if (bytes is { Length: > 0 })
                        client.PoolPutAsync(childVaultId, bytes).GetAwaiter().GetResult();
                }

                var rewritten = RewriteProjectId(record, childVaultId);
                client.SubmitRecordAsync(childVaultId, rewritten).GetAwaiter().GetResult();
                recordIds.Add(entry.RecordId);
            }
        }
        catch (Exception ex)
        {
            return new CloneResult { Error = $"Core clone failed: {ex.Message}" };
        }

        var pkg = new TipPackage
        {
            TipRecordId = tipRecordId,
            TipArtifactHash = tipHash,
            TipByteLength = tipBytes.LongLength,
            ParentVaultId = parentVaultId,
            ChildVaultId = childVaultId,
        };
        pkg.HistoryRecordIds.AddRange(recordIds);
        pkg.PoolHashes.AddRange(poolHashes);

        return new CloneResult { Ok = true, Package = pkg };
    }

    private static byte[] ExportDocBytes(RhinoDoc doc)
    {
        var tmp = Path.Combine(Path.GetTempPath(), $"ooo-fork-{Guid.NewGuid():N}.3dm");
        try
        {
            var opts = new FileWriteOptions();
            opts.SuppressDialogBoxes = true;
            if (!doc.Write3dmFile(tmp, opts))
                throw new InvalidOperationException("Write3dmFile returned false.");
            return File.ReadAllBytes(tmp);
        }
        finally
        {
            try { if (File.Exists(tmp)) File.Delete(tmp); } catch { /* ignore */ }
        }
    }

    private static List<HistoryEntry> SliceToTip(HistoryEntry[] entries, string tipRecordId)
    {
        var list = new List<HistoryEntry>();
        foreach (var e in entries)
        {
            list.Add(e);
            if (string.Equals(e.RecordId, tipRecordId, StringComparison.Ordinal))
                break;
        }

        // If tip not found on this timeline, keep full history (still better than hollow).
        if (list.Count == 0
            || !string.Equals(list[list.Count - 1].RecordId, tipRecordId, StringComparison.Ordinal))
        {
            return entries.ToList();
        }

        return list;
    }

    private static void CollectPoolHashes(JsonElement record, HashSet<string> hashes)
    {
        Walk(record);

        void Walk(JsonElement el)
        {
            switch (el.ValueKind)
            {
                case JsonValueKind.Object:
                    foreach (var prop in el.EnumerateObject())
                    {
                        if ((prop.NameEquals("content_hash") || prop.NameEquals("contentHash"))
                            && prop.Value.ValueKind == JsonValueKind.String)
                        {
                            var h = prop.Value.GetString();
                            if (!string.IsNullOrWhiteSpace(h)) hashes.Add(h!);
                        }
                        else
                        {
                            Walk(prop.Value);
                        }
                    }
                    break;
                case JsonValueKind.Array:
                    foreach (var item in el.EnumerateArray())
                        Walk(item);
                    break;
                case JsonValueKind.String:
                    var s = el.GetString();
                    if (s is not null
                        && s.StartsWith("sha256:", StringComparison.Ordinal)
                        && s.Length > 10)
                    {
                        hashes.Add(s);
                    }
                    break;
            }
        }
    }

    private static JsonElement RewriteProjectId(JsonElement record, string childVaultId)
    {
        var node = JsonNode.Parse(record.GetRawText()) as JsonObject
                   ?? throw new InvalidOperationException("Record is not a JSON object.");
        node["project_id"] = childVaultId;
        if (node["projectId"] is not null)
            node["projectId"] = childVaultId;
        using var doc = JsonDocument.Parse(node.ToJsonString());
        return doc.RootElement.Clone();
    }
}
