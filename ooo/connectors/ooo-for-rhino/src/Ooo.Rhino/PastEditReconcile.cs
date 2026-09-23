using System;
using System.Collections.Generic;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>
/// A past edit that appends to the Working tip without an armed Time Machine command was
/// measured against the past canvas, not against the tip. Left alone, the new tip state on
/// Core = tip + past delta, while the canvas = past + delta: nodes created between the two
/// moments come back on the next Land, moved nodes snap to a pose the user never saw.
/// Extend the batch so Core's new state equals the canvas: tip nodes missing on canvas are
/// removed; tip nodes at a different pose get a move. Anything we cannot express exactly
/// (canvas node dead at tip, shape changed between the two moments) is counted, logged and
/// reported, never guessed.
/// </summary>
internal static class PastEditReconcile
{
    internal const string Rule =
        "Past edit appended to tip must make Core's new state equal the canvas. "
        + "Reconcile removes tip-only nodes and re-poses moved ones; never invents geometry.";

    internal sealed class Result
    {
        public bool Applied { get; init; }
        public int Removed { get; init; }
        public int Reposed { get; init; }
        public int Unresolved { get; init; }
        public string Reason { get; init; } = "";
    }

    /// <summary>
    /// Pure core so OooSelfTest can run it without a Rhino document.
    /// <paramref name="canvasByNode"/> = node → pose of every alive node on canvas.
    /// <paramref name="canvasShapeByNode"/> = node → content hash on canvas (null = unknown).
    /// </summary>
    internal static Result Extend(
        IReadOnlyDictionary<string, SelfLearnService.NodeSnapshot> tipAlive,
        IReadOnlyDictionary<string, double[]> canvasByNode,
        Func<string, string?> canvasShapeByNode,
        List<RecordBuilder.SpatialMovePayload> moves,
        List<string> removedNodeIds)
    {
        var moved = new HashSet<string>(StringComparer.Ordinal);
        foreach (var m in moves) moved.Add(m.NodeId);
        var removed = new HashSet<string>(removedNodeIds, StringComparer.Ordinal);

        var removedCount = 0;
        var reposed = 0;
        var unresolved = 0;

        foreach (var kvp in tipAlive)
        {
            var node = kvp.Key;
            var tip = kvp.Value;
            if (!canvasByNode.TryGetValue(node, out var canvasPose))
            {
                if (removed.Add(node))
                {
                    removedNodeIds.Add(node);
                    removedCount++;
                }
                continue;
            }

            if (removed.Contains(node)) continue;

            var canvasHash = canvasShapeByNode(node);
            if (!string.IsNullOrEmpty(canvasHash)
                && !string.IsNullOrEmpty(tip.ContentHash)
                && !string.Equals(canvasHash, tip.ContentHash, StringComparison.Ordinal))
            {
                // Shape differs between the two moments: a reshape payload needs pool bytes we
                // do not have here. Count it; the next Idle ground truth still photographs it.
                unresolved++;
                continue;
            }

            if (moved.Contains(node)) continue;
            if (tip.Matrix is not { Length: 16 } || canvasPose is not { Length: 16 }) continue;
            if (SamePose(tip.Matrix, canvasPose)) continue;

            moves.Add(new RecordBuilder.SpatialMovePayload(node, tip.Matrix, canvasPose));
            moved.Add(node);
            reposed++;
        }

        foreach (var node in canvasByNode.Keys)
        {
            if (!tipAlive.ContainsKey(node)) unresolved++;
        }

        return new Result
        {
            Applied = true,
            Removed = removedCount,
            Reposed = reposed,
            Unresolved = unresolved,
            Reason = "ok",
        };
    }

    /// <summary>Rhino entry: reads the session's live identity and the tip's trusted ground truth.</summary>
    internal static Result ExtendFromSession(
        DocumentSession session,
        string tipRecordId,
        List<RecordBuilder.SpatialMovePayload> moves,
        List<string> removedNodeIds)
    {
        if (string.IsNullOrEmpty(session.ProjectId) || string.IsNullOrEmpty(tipRecordId))
            return new Result { Applied = false, Reason = "no session" };

        if (!SelfLearnService.TryGetRecordSnapshot(session, session.ProjectId!, tipRecordId, out var tipSnap)
            || tipSnap.Alive.Count == 0)
        {
            return new Result { Applied = false, Reason = "tip ground truth missing or untrusted" };
        }

        var canvas = new Dictionary<string, double[]>(StringComparer.Ordinal);
        foreach (var id in session.TrackedObjectIds)
        {
            if (session.HasRemovedRecord(id)) continue;
            if (!session.TryGetObject(id, out var st) || string.IsNullOrEmpty(st.NodeId)) continue;
            if (st.Matrix is not { Length: 16 }) continue;
            canvas[st.NodeId] = st.Matrix;
        }

        var result = Extend(
            tipSnap.Alive,
            canvas,
            node => session.TryGetGeomShape(node, out var h) ? h : null,
            moves,
            removedNodeIds);

        EsiPlatformClient.EmitFireAndForget("past_edit.reconciled", new Dictionary<string, object>
        {
            ["vault_id"] = session.ProjectId ?? "",
            ["tip_record_id"] = tipRecordId,
            ["from_record_id"] = session.WorkingRecordId ?? "",
            ["removed"] = result.Removed,
            ["reposed"] = result.Reposed,
            ["unresolved"] = result.Unresolved,
        });
        return result;
    }

    private static bool SamePose(double[] a, double[] b)
    {
        for (var i = 0; i < 16; i++)
        {
            if (Math.Abs(a[i] - b[i]) > 1e-9) return false;
        }
        return true;
    }

    /// <summary>Pure policy test for OooSelfTest.</summary>
    internal static bool SelfTest(out string detail)
    {
        var identity = TransformMatrix.Identity();
        var shifted = (double[])identity.Clone();
        shifted[3] = 20; // x translation in row-major 4x4

        var tip = new Dictionary<string, SelfLearnService.NodeSnapshot>(StringComparer.Ordinal)
        {
            ["n_keep"] = new() { NodeId = "n_keep", Matrix = identity, ContentHash = "sha:a" },
            ["n_moved_since"] = new() { NodeId = "n_moved_since", Matrix = shifted, ContentHash = "sha:b" },
            ["n_created_since"] = new() { NodeId = "n_created_since", Matrix = identity, ContentHash = "sha:c" },
            ["n_reshaped_since"] = new() { NodeId = "n_reshaped_since", Matrix = identity, ContentHash = "sha:tip" },
        };
        var canvas = new Dictionary<string, double[]>(StringComparer.Ordinal)
        {
            ["n_keep"] = identity,
            ["n_moved_since"] = identity,
            ["n_reshaped_since"] = identity,
            ["n_dead_at_tip"] = identity,
        };
        var moves = new List<RecordBuilder.SpatialMovePayload>();
        var removed = new List<string>();
        var r = Extend(
            tip,
            canvas,
            node => node == "n_reshaped_since" ? "sha:past" : null,
            moves,
            removed);

        if (r.Removed != 1 || !removed.Contains("n_created_since"))
        { detail = "tip-only node must be removed"; return false; }
        if (r.Reposed != 1 || moves.Count != 1 || moves[0].NodeId != "n_moved_since"
            || !SamePose(moves[0].NewMatrix, identity))
        { detail = "moved-since node must be re-posed to canvas"; return false; }
        if (r.Unresolved != 2)
        { detail = $"reshaped-since + dead-at-tip must be counted, got {r.Unresolved}"; return false; }

        // Second pass is idempotent.
        var r2 = Extend(tip, canvas, _ => null, moves, removed);
        if (r2.Removed != 0 || r2.Reposed != 0)
        { detail = "reconcile must be idempotent"; return false; }

        detail = Rule;
        return true;
    }
}
