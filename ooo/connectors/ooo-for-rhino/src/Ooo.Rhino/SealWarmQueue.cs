using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using Ooo.Client;
using Rhino;
using Rhino.DocObjects;
using Rhino.Geometry;

namespace Ooo.Rhino;

/// <summary>
/// Single cancellable warm worker: builds hidden <see cref="SealGeometryCache"/> sets from
/// local ground truth + pool on Idle slices so Seal/Moment scrub never waits on cold Land.
/// Preempts in-flight work when the user jumps to another tip (abandon mid-rebuild).
/// </summary>
internal static class SealWarmQueue
{
    internal enum Priority
    {
        Background = 0,
        Neighbor = 1,
        Hover = 2,
        AfterSeal = 3,
        ClickFront = 4,
    }

    private const int MaxObjectsPerIdleSlice = 4;
    private const int MaxSliceMs = 8;
    private const int HoverObjectsPerIdleSlice = 48;
    private const int HoverSliceMs = 32;
    private const int MaxQueued = 24;

    private static readonly object Gate = new();
    private static readonly LinkedList<WarmJob> Queue = new();
    private static WarmJob? _current;
    private static bool _idleHooked;
    private static int _generation;

    private sealed class WarmJob
    {
        public uint DocSerial;
        public string VaultId = "";
        public string RecordId = "";
        public Priority Priority;
        public int Generation;
        public int NextIndex;
        public List<SelfLearnService.NodeSnapshot> Nodes = new();
        public SealGeometryCache.BuildBuffer? Buffer;
    }

    internal static string? StatusLine
    {
        get
        {
            lock (Gate)
            {
                if (_current is null) return null;
                var done = _current.NextIndex;
                var total = _current.Nodes.Count;
                return $"Warming {BranchService.ShortRecordId(_current.RecordId)} {done}/{total}";
            }
        }
    }

    /// <summary>Enqueue a record for hidden cache build. Higher priority preempts a lower in-flight job.</summary>
    internal static void Enqueue(
        RhinoDoc doc,
        DocumentSession session,
        string recordId,
        Priority priority)
    {
        if (doc is null || session is null) return;
        if (string.IsNullOrWhiteSpace(session.ProjectId) || string.IsNullOrWhiteSpace(recordId))
            return;
        if (recordId.StartsWith("(", StringComparison.Ordinal)) return;
        if (SealGeometryCache.Has(session.ProjectId!, recordId)) return;
        if ((!SelfLearnService.HasRecoverableGeometry(session.ProjectId!, recordId)
             && !SelfLearnService.HasLocalGeometry(session.ProjectId!, recordId))
            // Same trust rule as Land: a snapshot stamped under the wrong tip must not warm either.
            || !SelfLearnService.TryGetRecordSnapshot(session, session.ProjectId!, recordId, out var trusted)
            || trusted.Alive.Count == 0)
        {
            // Still prefetch pull/pool via existing warm path; cannot build A without trusted GT/pool.
            var client = OooRhinoPlugin.Instance?.Client;
            if (client is not null)
                LandWarmService.ScheduleSealTips(doc, session, client, new[] { recordId });
            return;
        }

        lock (Gate)
        {
            // Already queued: bump priority.
            for (var n = Queue.First; n is not null; n = n.Next)
            {
                if (n.Value.DocSerial == doc.RuntimeSerialNumber
                    && string.Equals(n.Value.VaultId, session.ProjectId, StringComparison.Ordinal)
                    && string.Equals(n.Value.RecordId, recordId, StringComparison.Ordinal))
                {
                    if (priority > n.Value.Priority)
                        n.Value.Priority = priority;
                    ResortUnlocked();
                    EnsureIdleUnlocked();
                    return;
                }
            }

            if (_current is not null
                && _current.DocSerial == doc.RuntimeSerialNumber
                && string.Equals(_current.VaultId, session.ProjectId, StringComparison.Ordinal)
                && string.Equals(_current.RecordId, recordId, StringComparison.Ordinal))
            {
                if (priority > _current.Priority)
                    _current.Priority = priority;
                return;
            }

            // Hover scrub: keep only the latest Hover target queued (prior geometry stays visible).
            if (priority >= Priority.Hover)
                DropStaleHoverJobsUnlocked(doc.RuntimeSerialNumber, session.ProjectId!, recordId);

            // Preempt lower-priority in-flight when user jumps (tired of waiting).
            // Never cancel an equal-priority Hover with another Hover (thrash).
            if (_current is not null && priority > _current.Priority)
                CancelCurrentUnlocked(preempted: true);

            if (Queue.Count >= MaxQueued)
            {
                // Drop oldest background job.
                for (var n = Queue.Last; n is not null; n = n.Previous)
                {
                    if (n.Value.Priority == Priority.Background)
                    {
                        Queue.Remove(n);
                        break;
                    }
                }
            }

            Queue.AddLast(new WarmJob
            {
                DocSerial = doc.RuntimeSerialNumber,
                VaultId = session.ProjectId!,
                RecordId = recordId,
                Priority = priority,
            });
            ResortUnlocked();
            EnsureIdleUnlocked();
        }
    }

    internal static void EnqueueMany(
        RhinoDoc doc,
        DocumentSession session,
        IEnumerable<string> recordIds,
        Priority priority)
    {
        foreach (var id in recordIds)
            Enqueue(doc, session, id, priority);
    }

    internal static void CancelAll(string? vaultId = null)
    {
        lock (Gate)
        {
            if (_current is not null
                && (vaultId is null
                    || string.Equals(_current.VaultId, vaultId, StringComparison.Ordinal)))
                CancelCurrentUnlocked(preempted: false);

            if (vaultId is null)
                Queue.Clear();
            else
            {
                for (var n = Queue.First; n is not null; )
                {
                    var next = n.Next;
                    if (string.Equals(n.Value.VaultId, vaultId, StringComparison.Ordinal))
                        Queue.Remove(n);
                    n = next;
                }
            }
        }
    }

    /// <summary>Drop in-flight / queued warm for one record (before cold Land promotes viewport).</summary>
    internal static void CancelRecord(string vaultId, string recordId)
    {
        if (string.IsNullOrEmpty(vaultId) || string.IsNullOrEmpty(recordId)) return;
        lock (Gate)
        {
            if (_current is not null
                && string.Equals(_current.VaultId, vaultId, StringComparison.Ordinal)
                && string.Equals(_current.RecordId, recordId, StringComparison.Ordinal))
                CancelCurrentUnlocked(preempted: true);

            for (var n = Queue.First; n is not null; )
            {
                var next = n.Next;
                if (string.Equals(n.Value.VaultId, vaultId, StringComparison.Ordinal)
                    && string.Equals(n.Value.RecordId, recordId, StringComparison.Ordinal))
                    Queue.Remove(n);
                n = next;
            }
        }
    }


    private static void DropStaleHoverJobsUnlocked(uint docSerial, string vaultId, string keepRecordId)
    {
        for (var n = Queue.First; n is not null; )
        {
            var next = n.Next;
            var j = n.Value;
            if (j.DocSerial == docSerial
                && string.Equals(j.VaultId, vaultId, StringComparison.Ordinal)
                && j.Priority == Priority.Hover
                && !string.Equals(j.RecordId, keepRecordId, StringComparison.Ordinal))
            {
                Queue.Remove(n);
            }
            n = next;
        }
    }

    private static void CancelCurrentUnlocked(bool preempted)
    {
        if (_current is null) return;
        var job = _current;
        _current = null;
        _generation++;
        job.Generation = -1;
        var doc = RhinoDoc.FromRuntimeSerialNumber(job.DocSerial);
        if (doc is not null && job.Buffer is not null)
            SealGeometryCache.DiscardBuildBuffer(doc, job.Buffer);
        EsiPlatformClient.EmitFireAndForget(preempted ? "warm.preempted" : "warm.cancelled",
            new Dictionary<string, object>
            {
                ["vault_id"] = job.VaultId,
                ["record_id"] = job.RecordId,
            });
        OooLog.Debug(
            $"OOO warm {(preempted ? "preempted" : "cancelled")} @ {BranchService.ShortRecordId(job.RecordId)}");
    }

    private static void ResortUnlocked()
    {
        if (Queue.Count < 2) return;
        var ordered = Queue.OrderByDescending(j => (int)j.Priority).ToList();
        Queue.Clear();
        foreach (var j in ordered)
            Queue.AddLast(j);
    }

    private static void EnsureIdleUnlocked()
    {
        if (_idleHooked) return;
        _idleHooked = true;
        RhinoApp.Idle += OnIdle;
    }

    private static void OnIdle(object? sender, EventArgs e)
    {
        WarmJob? job;
        lock (Gate)
        {
            if (_current is null)
            {
                if (Queue.Count == 0)
                {
                    RhinoApp.Idle -= OnIdle;
                    _idleHooked = false;
                    return;
                }
                _current = Queue.First!.Value;
                Queue.RemoveFirst();
                _current.Generation = ++_generation;
            }
            job = _current;
        }

        var doc = RhinoDoc.FromRuntimeSerialNumber(job.DocSerial);
        if (doc is null)
        {
            lock (Gate) { if (ReferenceEquals(_current, job)) _current = null; }
            return;
        }

        var session = DocumentSession.ForDocument(job.DocSerial);
        if (session.CommandCaptureDepth > 0) return;
        if (string.IsNullOrEmpty(session.ProjectId)
            || !string.Equals(session.ProjectId, job.VaultId, StringComparison.Ordinal))
        {
            lock (Gate)
            {
                if (ReferenceEquals(_current, job))
                    CancelCurrentUnlocked(preempted: false);
            }
            return;
        }

        if (SealGeometryCache.Has(job.VaultId, job.RecordId))
        {
            lock (Gate) { if (ReferenceEquals(_current, job)) _current = null; }
            return;
        }

        // Prepare node list once.
        if (job.Nodes.Count == 0)
        {
            if (!SelfLearnService.TryGetRecordSnapshot(session, job.VaultId, job.RecordId, out var snap)
                || snap.Alive.Count == 0)
            {
                lock (Gate) { if (ReferenceEquals(_current, job)) _current = null; }
                return;
            }

            job.Nodes = snap.Alive.Values.ToList();
            job.Buffer = SealGeometryCache.BeginBuildBuffer(job.VaultId, job.RecordId);
        }

        // Stale Hover: user already moved on; keep prior geometry visible and drop this build.
        if (job.Priority == Priority.Hover
            && !string.IsNullOrEmpty(session.ViewingRecordId)
            && !string.Equals(session.ViewingRecordId, job.RecordId, StringComparison.Ordinal)
            && !string.Equals(
                SelfLearnService.ResolveRecordId(job.VaultId, session.ViewingRecordId),
                job.RecordId,
                StringComparison.Ordinal))
        {
            if (job.Buffer is not null)
                SealGeometryCache.DiscardBuildBuffer(doc, job.Buffer);
            lock (Gate) { if (ReferenceEquals(_current, job)) _current = null; }
            return;
        }

        var maxObjs = job.Priority >= Priority.Hover ? HoverObjectsPerIdleSlice : MaxObjectsPerIdleSlice;
        var maxMs = job.Priority >= Priority.Hover ? HoverSliceMs : MaxSliceMs;
        var sw = Stopwatch.StartNew();
        var built = 0;
        while (job.NextIndex < job.Nodes.Count
               && built < maxObjs
               && sw.ElapsedMilliseconds < maxMs)
        {
            int gen;
            lock (Gate) gen = job.Generation;
            if (gen < 0) return; // cancelled

            var node = job.Nodes[job.NextIndex++];
            if (!TryAppendHiddenObject(doc, session, job, node))
            {
                // Missing pool blob — skip node; scrub may still work partially or cold Land later.
                OooLog.Debug(
                    $"OOO warm skip node {node.NodeId} @ {BranchService.ShortRecordId(job.RecordId)}");
            }
            built++;
        }

        if (job.NextIndex < job.Nodes.Count)
            return; // continue next Idle

        // Commit buffer into cache (hidden).
        if (job.Buffer is not null)
        {
            SealGeometryCache.CommitBuildBuffer(doc, session, job.Buffer);
            EsiPlatformClient.EmitFireAndForget("warm.build_ms", new Dictionary<string, object>
            {
                ["vault_id"] = job.VaultId,
                ["record_id"] = job.RecordId,
                ["objects"] = job.Buffer.Count,
                ["ms"] = sw.ElapsedMilliseconds,
            });
            OooLog.Debug(
                $"OOO warm ready @ {BranchService.ShortRecordId(job.RecordId)} ({job.Buffer.Count} objs)");
            // Activate immediately if the user is still looking at this record (hybrid EchoHistory API).
            EchoHistory.OnWarmReady(doc, session, job.RecordId);
        }

        lock (Gate)
        {
            if (ReferenceEquals(_current, job))
                _current = null;
        }
    }

    private static bool TryAppendHiddenObject(
        RhinoDoc doc,
        DocumentSession session,
        WarmJob job,
        SelfLearnService.NodeSnapshot node)
    {
        if (job.Buffer is null) return false;
        if (string.IsNullOrWhiteSpace(node.ContentHash)) return false;

        // One materializer for every reader: genesis(content_hash) * matrix. Reuse the in-memory
        // genesis when Land / capture / a prior warm already decoded it; otherwise decode once and
        // cache so the synchronous scrub path (TryMaterializeScrub) can serve neighbours at ~0s.
        GeometryBase geo;
        ObjectAttributes? attrs = null;
        if (session.TryGetGenesisByHash(node.ContentHash, out var cached) && cached is not null)
        {
            geo = cached;
        }
        else
        {
            if (!LocalGeometryPool.TryGet(job.VaultId, node.ContentHash, out var bytes) || bytes.Length == 0)
                return false;
            if (!RhinoGeometryBlob.TryDeserialize(bytes, out var decoded, out attrs) || decoded is null)
                return false;
            geo = decoded;
            session.CacheGenesisByHash(node.ContentHash, decoded);
        }

        var placed = geo.Duplicate();
        if (node.Matrix is { Length: 16 })
            placed.Transform(RhinoTransformUtil.FromMatrix(node.Matrix));

        using (CaptureMute.Begin(session))
        {
            // Pool blobs are geometry-only (neutral layer); timeline owns layer/color.
            var poolAttrs = AppearanceState.ForGeometryPool(attrs);
            var id = SealGeometryCache.AddHiddenCacheObject(
                doc, placed, poolAttrs, job.RecordId);
            if (id == Guid.Empty) return false;

            job.Buffer.Add(id, node.NodeId, node.ContentHash, node.Matrix);

            var obj = doc.Objects.FindId(id);
            if (obj is null || obj.IsDeleted) return true;

            // Ground truth layer first (works even without a pull hit for local-only Moments).
            if (!string.IsNullOrEmpty(node.LayerId))
                ScrubAppearance.ApplyLayerOnly(doc, obj, node.LayerId!);

            // Best-effort layer/appearance while warm so first hover is correct.
            if (LandPullCache.TryGet(job.VaultId, job.RecordId, session.TimelineId ?? "tl_main", out var entities)
                || LandPullCache.TryGet(job.VaultId, job.RecordId, "tl_main", out entities))
            {
                foreach (var entity in entities)
                {
                    if (entity is null || entity.Removed) continue;
                    if (!string.Equals(entity.NodeId, node.NodeId, StringComparison.Ordinal)) continue;
                    obj = doc.Objects.FindId(id);
                    if (obj is null || obj.IsDeleted) break;
                    var baseline = session.GetAppearanceBaseline(node.NodeId)
                                   ?? AppearanceState.NeutralBaseline();
                    AppearanceState.ApplyAtRecord(
                        doc, obj, entity.Appearance?.Properties, baseline, landMode: true);
                    break;
                }
            }

            // Ground truth layer wins over pull (hybrid rule: observed viewport is authoritative).
            if (!string.IsNullOrEmpty(node.LayerId))
            {
                obj = doc.Objects.FindId(id);
                if (obj is not null && !obj.IsDeleted)
                    ScrubAppearance.ApplyLayerOnly(doc, obj, node.LayerId!);
            }

            return true;
        }
    }
}
