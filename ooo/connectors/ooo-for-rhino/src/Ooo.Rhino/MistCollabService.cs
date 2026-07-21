using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Mist Phase 2-4: presence, live session, op apply, checkpoint, analytics (no mesh bytes).
/// </summary>
public static class MistCollabService
{
    private static long _clientClock;

    public static string DocumentIdFor(RhinoDoc? doc)
    {
        // Pilot: one live room per vault so teammates join without matching .3dm filenames.
        // Override with OOO_MIST_DOCUMENT_ID for multi-doc experiments.
        var env = Environment.GetEnvironmentVariable("OOO_MIST_DOCUMENT_ID");
        if (!string.IsNullOrWhiteSpace(env))
            return env.Trim();

        var path = doc?.Path;
        if (!string.IsNullOrWhiteSpace(path))
        {
            // Still record filename for presence labels, but live key stays "primary" unless env set.
            _ = Path.GetFileNameWithoutExtension(path);
        }
        return "primary";
    }

    public static string FormatLiveStatus(DocumentSession session)
    {
        if (!HasOpenLive(session))
        {
            var liveGate = MistVaultRoles.LiveEnabled ? "canvas ready" : "canvas gated off";
            return $"Mist idle ({liveGate}) - shell {session.MistShellDocumentId}";
        }
        var seat = session.MistLiveIsMutator ? "editing" : "following";
        var ws = MistLiveSocket.IsConnected ? "ws" : "poll";
        var part = string.Equals(session.MistActiveDocumentId, session.MistShellDocumentId, StringComparison.OrdinalIgnoreCase)
            ? "shell"
            : $"part:{session.MistActiveDocumentId}";
        return $"Canvas {session.MistLiveSessionId} · {seat} · {part} · {ws} · seq {session.MistLiveLastSeq}";
    }

    /// <summary>Soft Land main when a vault tip signal arrives and we are viewing main.</summary>
    public static void HandleVaultTip(DocumentSession session, string? timelineId, string? headRecordId)
    {
        if (string.IsNullOrEmpty(headRecordId)) return;
        if (!string.IsNullOrEmpty(timelineId)
            && !string.Equals(timelineId, TimelineFamily.RootTimelineId, StringComparison.Ordinal))
            return;

        if (string.Equals(session.MistLastMainTipHead, headRecordId, StringComparison.Ordinal))
            return;
        session.MistLastMainTipHead = headRecordId;

        var doc = RhinoDoc.ActiveDoc;
        var client = OooRhinoPlugin.Instance.Client;
        if (doc is null || client is null || string.IsNullOrEmpty(session.ProjectId))
        {
            RhinoApp.WriteLine($"OOO Mist: main tip advanced to {headRecordId} (refresh when ready).");
            return;
        }

        if (!string.Equals(session.TimelineId, TimelineFamily.RootTimelineId, StringComparison.Ordinal))
        {
            RhinoApp.WriteLine(
                $"OOO Mist: main tip is now {headRecordId}. Switch to main / Return to main to Land it (pool-first).");
            return;
        }

        if (session.SuppressCapture || session.CommandCaptureDepth > 0)
        {
            RhinoApp.WriteLine($"OOO Mist: main tip {headRecordId} queued (finish active command).");
            return;
        }

        try
        {
            var land = LandService.ApplySpatial(doc, session, client, headRecordId, force: true);
            session.TimelineHead = headRecordId;
            RhinoApp.WriteLine(land.Ok
                ? $"OOO Mist: soft-Landed main tip {headRecordId} (pool-first)."
                : $"OOO Mist: main tip {headRecordId} Land soft-failed: {land.Error}");
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO Mist: main tip refresh failed ({ex.Message})");
        }
    }

    /// <summary>After connect: join open canvas if any (ambient shared canvas).</summary>
    public static void TryEnterCanvasQuiet(OooHttpClient client, DocumentSession session, RhinoDoc? doc)
    {
        if (!MistVaultRoles.CanLiveObserve()) return;
        if (HasOpenLive(session)) return;
        if (string.IsNullOrEmpty(session.ProjectId)) return;
        try
        {
            var msg = JoinOpenDocument(client, session, doc, preferMutator: MistVaultRoles.CanLiveMutate(session.ProjectId));
            if (msg.IndexOf("No open", StringComparison.OrdinalIgnoreCase) >= 0)
                return;
            RhinoApp.WriteLine($"OOO Mist: {msg}");
            MistComposition.PullComposition(client, session);
        }
        catch
        {
            // Ambient join is best-effort.
        }
    }

    /// <summary>Broadcast main tip after promote/marriage (no mesh).</summary>
    public static void EmitMainTip(
        OooHttpClient client,
        DocumentSession session,
        string headRecordId,
        string? label = null)
    {
        if (string.IsNullOrEmpty(session.ProjectId) || string.IsNullOrEmpty(headRecordId))
            return;
        try
        {
            client.PostVaultTipAsync(
                    session.ProjectId!,
                    TimelineFamily.RootTimelineId,
                    headRecordId,
                    label)
                .GetAwaiter().GetResult();
            session.MistLastMainTipHead = headRecordId;
        }
        catch (Exception ex)
        {
            RhinoApp.WriteLine($"OOO Mist: vault tip soft-failed ({ex.Message})");
        }
    }

    public static string HeartbeatPresence(
        OooHttpClient client,
        DocumentSession session,
        RhinoDoc? doc,
        string? tipHead = null,
        string? tipLabel = null)
    {
        if (string.IsNullOrEmpty(session.ProjectId))
            return "Not connected.";

        var documentId = DocumentIdFor(doc);
        MistTipPatch? tip = null;
        if (!string.IsNullOrEmpty(tipHead))
        {
            tip = new MistTipPatch
            {
                TimelineId = session.TimelineId,
                HeadRecordId = tipHead!,
                Label = tipLabel,
            };
        }

        try
        {
            var resp = client.PostPresenceAsync(
                    session.ProjectId!,
                    session.Actor,
                    documentId,
                    session.TimelineId,
                    "editing",
                    tip)
                .GetAwaiter()
                .GetResult();

            Emit("mist.presence", session.ProjectId, documentId);

            var others = (resp.Peers ?? Array.Empty<MistPresencePeer>())
                .Where(p => !string.Equals(p.DisplayName, session.Actor, StringComparison.OrdinalIgnoreCase)
                            || !string.Equals(p.DocumentId, documentId, StringComparison.OrdinalIgnoreCase))
                .ToList();
            if (others.Count == 0)
                return $"Presence ok - alone on {documentId}";

            var bits = others.Select(p =>
            {
                var tipBit = p.Tip is { HeadRecordId.Length: > 0 }
                    ? $" tip {Short(p.Tip.HeadRecordId)}"
                    : "";
                return $"{p.DisplayName}@{p.TimelineId.Replace("tl_", "")}{tipBit}";
            });
            return $"Online: {string.Join(", ", bits)}";
        }
        catch (Exception ex)
        {
            return $"Presence failed: {ex.Message}";
        }
    }

    public static string StartLiveMutator(OooHttpClient client, DocumentSession session, RhinoDoc? doc)
    {
        if (string.IsNullOrEmpty(session.ProjectId))
            return "Not connected.";
        if (!MistVaultRoles.CanLiveObserve())
            return "Mist live is disabled for this account (feature ring).";
        if (!MistVaultRoles.CanLiveMutate(session.ProjectId))
            return "Your Mist role cannot mutate live.";

        var documentId = DocumentIdFor(doc);
        try
        {
            var live = client.CreateLiveAsync(session.ProjectId!, documentId, asMutator: true)
                .GetAwaiter()
                .GetResult();
            session.MistLiveSessionId = live.SessionId;
            session.MistLiveDocumentId = documentId;
            session.MistLiveLastSeq = 0;
            session.MistLiveIsMutator = true;
            MistLiveSocket.Start(client, session);
            MistLiveKeepAlive.Start(client, session);
            Emit("mist.live_join", session.ProjectId, documentId, new Dictionary<string, object>
            {
                ["seat"] = "mutator",
                ["session_id"] = live.SessionId,
            });
            return $"Canvas opened - {live.SessionId} (shell {documentId}) - editors {live.MutatorCount}/{live.MutatorMax}. Teammate: Follow / Edit.";
        }
        catch (Exception ex)
        {
            var msg = ex.Message ?? "";
            if (msg.IndexOf("SESSION_EXISTS", StringComparison.OrdinalIgnoreCase) >= 0)
                return JoinOpenDocument(client, session, doc, preferMutator: true)
                       + " (joined existing canvas)";
            return $"Open canvas failed: {ex.Message}";
        }
    }

    /// <summary>
    /// Discover open live on this vault document and join (mutator if seat free, else observe).
    /// </summary>
    public static string JoinOpenDocument(
        OooHttpClient client,
        DocumentSession session,
        RhinoDoc? doc,
        bool preferMutator = true)
    {
        if (string.IsNullOrEmpty(session.ProjectId))
            return "Not connected.";
        if (!MistVaultRoles.CanLiveObserve())
            return "Mist live is disabled for this account (feature ring).";

        var documentId = DocumentIdFor(doc);
        try
        {
            var open = client.GetOpenLiveAsync(session.ProjectId!, documentId).GetAwaiter().GetResult();
            if (open is null || string.IsNullOrEmpty(open.SessionId))
                return $"No open canvas on shell '{documentId}'. Use Open canvas first.";

            var wantMutator = preferMutator && MistVaultRoles.CanLiveMutate(session.ProjectId);
            try
            {
                var live = client.JoinLiveAsync(
                        session.ProjectId!,
                        documentId,
                        open.SessionId,
                        seat: wantMutator ? "mutator" : "observer")
                    .GetAwaiter()
                    .GetResult();
                BindLocalLive(client, session, documentId, live, isMutator: wantMutator);
                var seat = wantMutator ? "mutator" : "observer";
                return $"Joined canvas {live.SessionId} as {seat} - editors {live.MutatorCount}/{live.MutatorMax}";
            }
            catch (Exception joinEx)
            {
                var jmsg = joinEx.Message ?? "";
                if (wantMutator
                    && (jmsg.IndexOf("SEAT_FULL", StringComparison.OrdinalIgnoreCase) >= 0
                        || jmsg.IndexOf("409", StringComparison.OrdinalIgnoreCase) >= 0))
                {
                    var live = client.JoinLiveAsync(
                            session.ProjectId!,
                            documentId,
                            open.SessionId,
                            seat: "observer")
                        .GetAwaiter()
                        .GetResult();
                    BindLocalLive(client, session, documentId, live, isMutator: false);
                    return $"Editors full - following {live.SessionId}. Use Take edit when a seat frees.";
                }
                throw;
            }
        }
        catch (Exception ex)
        {
            return $"Follow / Edit failed: {ex.Message}";
        }
    }

    public static string JoinLiveObserve(OooHttpClient client, DocumentSession session, RhinoDoc? doc, string? sessionId)
    {
        if (string.IsNullOrEmpty(session.ProjectId))
            return "Not connected.";
        if (!MistVaultRoles.CanLiveObserve())
            return "Mist live is disabled for this account (feature ring).";

        if (string.IsNullOrWhiteSpace(sessionId))
            return JoinOpenDocument(client, session, doc, preferMutator: false);

        var documentId = DocumentIdFor(doc);
        try
        {
            var live = client.JoinLiveAsync(session.ProjectId!, documentId, sessionId!, seat: "observer")
                .GetAwaiter()
                .GetResult();
            BindLocalLive(client, session, documentId, live, isMutator: false);
            return $"Observing live - {live.SessionId} - seats {live.Seats?.Length ?? 0}";
        }
        catch (Exception ex)
        {
            return $"Live observe failed: {ex.Message}";
        }
    }

    private static void BindLocalLive(
        OooHttpClient client,
        DocumentSession session,
        string documentId,
        MistLiveSession live,
        bool isMutator)
    {
        session.MistLiveSessionId = live.SessionId;
        session.MistLiveDocumentId = documentId;
        session.MistLiveLastSeq = Math.Max(0, live.NextSeq - 1);
        session.MistLiveIsMutator = isMutator;
        MistLiveSocket.Start(client, session);
        MistLiveKeepAlive.Start(client, session);
        Emit("mist.live_join", session.ProjectId, documentId, new Dictionary<string, object>
        {
            ["seat"] = isMutator ? "mutator" : "observer",
            ["session_id"] = live.SessionId,
        });
    }

    /// <summary>
    /// O3: observer (or new joiner) claims a mutator seat when one is free.
    /// </summary>
    public static string ClaimMutatorSeat(OooHttpClient client, DocumentSession session, RhinoDoc? doc)
    {
        if (string.IsNullOrEmpty(session.ProjectId))
            return "Not connected.";
        if (!MistVaultRoles.CanLiveMutate(session.ProjectId))
            return "Your Mist role cannot hold a mutator seat.";
        if (string.IsNullOrEmpty(session.MistLiveSessionId)
            || string.IsNullOrEmpty(session.MistLiveDocumentId))
            return "Join or start a live session first.";
        if (session.MistLiveIsMutator)
            return "Already a mutator.";

        var documentId = session.MistLiveDocumentId!;
        var sessionId = session.MistLiveSessionId!;
        try
        {
            var live = client.JoinLiveAsync(session.ProjectId!, documentId, sessionId, seat: "mutator")
                .GetAwaiter()
                .GetResult();
            session.MistLiveIsMutator = true;
            MistLiveSocket.Start(client, session);
            MistLiveKeepAlive.Start(client, session);
            Emit("mist.live_join", session.ProjectId, documentId, new Dictionary<string, object>
            {
                ["seat"] = "mutator",
                ["session_id"] = live.SessionId,
                ["claim"] = true,
            });
            return $"Mutator seat claimed - {live.MutatorCount}/{live.MutatorMax} mutators";
        }
        catch (Exception ex)
        {
            var msg = ex.Message ?? "";
            if (msg.IndexOf("SEAT_FULL", StringComparison.OrdinalIgnoreCase) >= 0
                || msg.IndexOf("409", StringComparison.OrdinalIgnoreCase) >= 0)
                return "Mutator seats full (max 2). Stay as observer or wait until one leaves.";
            return $"Claim mutator failed: {ex.Message}";
        }
    }

    public static string PublishSpatialTip(OooHttpClient client, DocumentSession session, RhinoDoc doc)
    {
        if (string.IsNullOrEmpty(session.ProjectId)
            || string.IsNullOrEmpty(session.MistLiveSessionId)
            || string.IsNullOrEmpty(session.MistLiveDocumentId))
            return "No active live session.";
        if (!session.MistLiveIsMutator)
            return "Observers cannot publish MistOps.";

        try
        {
            _clientClock++;
            var ops = MistOpApply.CaptureSpatialOps(session, doc, _clientClock);
            foreach (var guid in session.TrackedObjectIds.ToList())
            {
                if (!session.TryGetObject(guid, out var st)) continue;
                if (!session.TryGetGeomShape(st.NodeId, out var hash) || string.IsNullOrEmpty(hash)) continue;
                var obj = doc.Objects.FindId(guid);
                if (obj is null || obj.IsDeleted) continue;
                var matrix = ObjectRegistry.ObservedLogicalMatrix(session, obj);
                ops.Add(MistOpApply.GeometryOp(session, st.NodeId, hash, matrix, _clientClock));
            }
            if (ops.Count == 0)
                return "Nothing tracked to publish.";

            var resp = client.PostLiveOpsAsync(
                    session.ProjectId!,
                    session.MistLiveDocumentId!,
                    session.MistLiveSessionId!,
                    ops.ToArray())
                .GetAwaiter()
                .GetResult();
            var applied = resp.Ops ?? Array.Empty<MistOpDto>();
            if (applied.Length > 0)
                session.MistLiveLastSeq = applied.Max(o => o.Seq);
            Emit("mist.live_ops", session.ProjectId, session.MistLiveDocumentId, new Dictionary<string, object>
            {
                ["op_count"] = applied.Length,
                ["channels"] = "spatial.set,geometry.set",
            });
            return $"Published {applied.Length} op(s) - seq {session.MistLiveLastSeq}";
        }
        catch (Exception ex)
        {
            return $"Publish failed: {ex.Message}";
        }
    }

    /// <summary>
    /// After a successful capture batch while live-mutator, push MistOps (no mesh bytes).
    /// </summary>
    public static string AutoPublishAfterCapture(
        OooHttpClient client,
        DocumentSession session,
        RhinoDoc doc,
        IReadOnlyList<RecordBuilder.SpatialMovePayload> moves,
        IReadOnlyList<RecordBuilder.GeometryModifyPayload> modifies,
        IReadOnlyList<string> removedNodeIds,
        IReadOnlyList<Guid> createdGuids,
        IReadOnlyList<RecordBuilder.MaterialChangePayload>? materials = null)
    {
        if (string.IsNullOrEmpty(session.ProjectId)
            || string.IsNullOrEmpty(session.MistLiveSessionId)
            || string.IsNullOrEmpty(session.MistLiveDocumentId)
            || !session.MistLiveIsMutator)
            return "";

        try
        {
            _clientClock++;
            var ops = new List<MistOpDto>();

            foreach (var move in moves)
                ops.Add(MistOpApply.SpatialOp(session, move.NodeId, move.NewMatrix, _clientClock));

            foreach (var mod in modifies)
            {
                double[]? matrix = null;
                if (session.TryGetGuidForNode(mod.NodeId, out var g) && session.TryGetObject(g, out var st))
                    matrix = st.Matrix;
                ops.Add(MistOpApply.GeometryOp(session, mod.NodeId, mod.NewRef.ContentHash, matrix, _clientClock));
                if (matrix is { Length: 16 })
                    ops.Add(MistOpApply.SpatialOp(session, mod.NodeId, matrix, _clientClock));
            }

            foreach (var id in createdGuids)
            {
                if (!session.TryGetObject(id, out var st)) continue;
                var obj = doc.Objects.FindId(id);
                if (obj is null || obj.IsDeleted) continue;
                var matrix = ObjectRegistry.ObservedLogicalMatrix(session, obj);
                if (session.TryGetGeomShape(st.NodeId, out var hash) && !string.IsNullOrEmpty(hash))
                    ops.Add(MistOpApply.NodeAddOp(session, st.NodeId, hash, matrix, _clientClock));
                else
                    ops.Add(MistOpApply.SpatialOp(session, st.NodeId, matrix, _clientClock));
            }

            foreach (var nodeId in removedNodeIds)
            {
                if (string.IsNullOrWhiteSpace(nodeId)) continue;
                ops.Add(MistOpApply.DeleteOp(session, nodeId, _clientClock));
            }

            AppendMaterialOps(session, materials, ops);

            if (ops.Count == 0) return "";

            var resp = client.PostLiveOpsAsync(
                    session.ProjectId!,
                    session.MistLiveDocumentId!,
                    session.MistLiveSessionId!,
                    ops.ToArray())
                .GetAwaiter()
                .GetResult();
            var applied = resp.Ops ?? Array.Empty<MistOpDto>();
            if (applied.Length > 0)
                session.MistLiveLastSeq = applied.Max(o => o.Seq);

            Emit("mist.live_ops", session.ProjectId, session.MistLiveDocumentId, new Dictionary<string, object>
            {
                ["op_count"] = applied.Length,
                ["channels"] = "auto",
                ["auto"] = true,
            });
            return $"auto-published {applied.Length} op(s)";
        }
        catch (Exception ex)
        {
            return $"auto-publish failed: {ex.Message}";
        }
    }

    /// <summary>Live mutator: push material / reshape MistOps after idle appearance capture.</summary>
    public static string AutoPublishAfterAppearance(
        OooHttpClient client,
        DocumentSession session,
        IReadOnlyList<RecordBuilder.MaterialChangePayload> materials,
        IReadOnlyList<RecordBuilder.GeometryModifyPayload> modifies)
    {
        if (string.IsNullOrEmpty(session.ProjectId)
            || string.IsNullOrEmpty(session.MistLiveSessionId)
            || string.IsNullOrEmpty(session.MistLiveDocumentId)
            || !session.MistLiveIsMutator)
            return "";

        try
        {
            _clientClock++;
            var ops = new List<MistOpDto>();
            foreach (var mod in modifies)
            {
                double[]? matrix = null;
                if (session.TryGetGuidForNode(mod.NodeId, out var g) && session.TryGetObject(g, out var st))
                    matrix = st.Matrix;
                ops.Add(MistOpApply.GeometryOp(session, mod.NodeId, mod.NewRef.ContentHash, matrix, _clientClock));
            }
            AppendMaterialOps(session, materials, ops);
            if (ops.Count == 0) return "";

            var resp = client.PostLiveOpsAsync(
                    session.ProjectId!,
                    session.MistLiveDocumentId!,
                    session.MistLiveSessionId!,
                    ops.ToArray())
                .GetAwaiter()
                .GetResult();
            var applied = resp.Ops ?? Array.Empty<MistOpDto>();
            if (applied.Length > 0)
                session.MistLiveLastSeq = applied.Max(o => o.Seq);
            Emit("mist.live_ops", session.ProjectId, session.MistLiveDocumentId, new Dictionary<string, object>
            {
                ["op_count"] = applied.Length,
                ["channels"] = "material,geometry",
                ["auto"] = true,
            });
            return $"auto-published {applied.Length} appearance op(s)";
        }
        catch (Exception ex)
        {
            return $"auto-publish appearance failed: {ex.Message}";
        }
    }

    private static void AppendMaterialOps(
        DocumentSession session,
        IReadOnlyList<RecordBuilder.MaterialChangePayload>? materials,
        List<MistOpDto> ops)
    {
        if (materials is null) return;
        foreach (var mat in materials)
        {
            if (!string.Equals(mat.Property, "material", StringComparison.OrdinalIgnoreCase))
                continue;
            var hash = MistOpApply.ReadContentHashFromJsonLiteral(mat.NewValueJson);
            if (string.IsNullOrWhiteSpace(hash)) continue;
            ops.Add(MistOpApply.MaterialOp(session, mat.NodeId, hash!, _clientClock));
        }
    }

    public static string PollLiveOps(OooHttpClient client, DocumentSession session, RhinoDoc? doc)
    {
        if (string.IsNullOrEmpty(session.ProjectId)
            || string.IsNullOrEmpty(session.MistLiveSessionId)
            || string.IsNullOrEmpty(session.MistLiveDocumentId))
            return "No active live session.";

        try
        {
            client.HeartbeatLiveAsync(
                    session.ProjectId!,
                    session.MistLiveDocumentId!,
                    session.MistLiveSessionId!)
                .GetAwaiter()
                .GetResult();

            var resp = client.GetLiveOpsAsync(
                    session.ProjectId!,
                    session.MistLiveDocumentId!,
                    session.MistLiveSessionId!,
                    session.MistLiveLastSeq)
                .GetAwaiter()
                .GetResult();
            var ops = resp.Ops ?? Array.Empty<MistOpDto>();
            var applied = 0;
            if (ops.Length > 0 && doc is not null)
            {
                applied = MistOpApply.ApplyOps(
                    doc, session, ops, observeTint: !session.MistLiveIsMutator, client);
                session.MistLiveLastSeq = ops.Max(o => o.Seq);
            }
            else if (ops.Length > 0)
            {
                session.MistLiveLastSeq = ops.Max(o => o.Seq);
            }

            Emit("mist.live_poll", session.ProjectId, session.MistLiveDocumentId, new Dictionary<string, object>
            {
                ["op_count"] = ops.Length,
                ["applied"] = applied,
            });

            return ops.Length == 0
                ? $"Live caught up (seq {session.MistLiveLastSeq})"
                : $"Live +{ops.Length} op(s), applied {applied} - seq {session.MistLiveLastSeq}";
        }
        catch (Exception ex)
        {
            return $"Live poll failed: {ex.Message}";
        }
    }

    /// <summary>F1/F3: pull ops since last ack seq when WS drops (no mesh bytes).</summary>
    public static async Task ResyncOpsFromSeqAsync(OooHttpClient client, DocumentSession session)
    {
        if (string.IsNullOrEmpty(session.ProjectId)
            || string.IsNullOrEmpty(session.MistLiveSessionId)
            || string.IsNullOrEmpty(session.MistLiveDocumentId))
            return;

        try
        {
            var open = await client
                .GetOpenLiveAsync(session.ProjectId!, session.MistLiveDocumentId!)
                .ConfigureAwait(false);
            if (open?.SessionId is null
                || !string.Equals(open.SessionId, session.MistLiveSessionId, StringComparison.Ordinal))
            {
                RhinoApp.InvokeOnUiThread(new Action(() =>
                    RhinoApp.WriteLine(
                        "OOO Mist: live session gone — durable head remains; rejoin when ready.")));
                return;
            }

            var resp = await client.GetLiveOpsAsync(
                    session.ProjectId!,
                    session.MistLiveDocumentId!,
                    session.MistLiveSessionId!,
                    session.MistLiveLastSeq)
                .ConfigureAwait(false);
            var ops = resp.Ops ?? Array.Empty<MistOpDto>();
            if (ops.Length == 0) return;

            RhinoApp.InvokeOnUiThread(new Action(() =>
            {
                var doc = RhinoDoc.ActiveDoc;
                if (doc is not null)
                {
                    MistOpApply.ApplyOps(
                        doc, session, ops, observeTint: !session.MistLiveIsMutator, client);
                }
                session.MistLiveLastSeq = ops.Max(o => o.Seq);
                RhinoApp.WriteLine(
                    $"OOO Mist: resynced {ops.Length} op(s) to seq {session.MistLiveLastSeq}");
            }));
        }
        catch
        {
            // reconnect loop continues
        }
    }

    /// <summary>
    /// Durable mist checkpoint (mutator) or observe snapshot-fork (O2): write tip to Chronicle.
    /// Observers / contributors always write a personal branch; Core live mark is mutator-only.
    /// </summary>
    public static string Checkpoint(OooHttpClient client, DocumentSession session, RhinoDoc doc)
    {
        if (string.IsNullOrEmpty(session.ProjectId))
            return "Not connected.";
        if (!MistVaultRoles.CanWriteBranch(session.ProjectId))
            return "Your Mist role cannot checkpoint or snapshot-fork.";

        var observeSnapshot = HasOpenLive(session) && !session.MistLiveIsMutator;

        try
        {
            var moves = new List<RecordBuilder.SpatialMovePayload>();
            foreach (var guid in session.TrackedObjectIds.ToList())
            {
                if (!session.TryGetObject(guid, out var st) || string.IsNullOrEmpty(st.NodeId)) continue;
                var obj = doc.Objects.FindId(guid);
                if (obj is null || obj.IsDeleted) continue;
                var oldMatrix = st.Matrix;
                var newMatrix = ObjectRegistry.ObservedLogicalMatrix(session, obj);
                if (!observeSnapshot && TransformMatrix.Equals(oldMatrix, newMatrix)) continue;
                moves.Add(new RecordBuilder.SpatialMovePayload(st.NodeId, oldMatrix, newMatrix));
            }

            if (moves.Count == 0)
                return observeSnapshot
                    ? "Nothing tracked to snapshot-fork."
                    : "Nothing changed to checkpoint.";

            var timeline = session.TimelineId;
            if (observeSnapshot || (!MistVaultRoles.CanSetMain(session.ProjectId) && TimelineFamily.IsRoot(timeline)))
            {
                // Contributors / observers: write a personal branch tip rather than tl_main.
                timeline = BranchService.NewBranchId();
                BranchRegistry.Register(
                    session.ProjectId!,
                    timeline,
                    TimelineFamily.RootTimelineId,
                    session.TimelineHead ?? session.SyncedRecordId ?? "unknown",
                    observeSnapshot ? "Mist observe snapshot" : "Mist checkpoint",
                    displayName: observeSnapshot
                        ? $"mist-snap-{session.Actor}"
                        : $"mist-{session.Actor}");
                session.TimelineId = timeline;
            }

            var predecessor = session.TimelineHead ?? session.SyncedRecordId;
            if (string.IsNullOrEmpty(predecessor))
                return "No timeline head for checkpoint.";

            var recordId = RecordBuilder.MintRecordId();
            var label = observeSnapshot
                ? $"Mist observe snapshot ({moves.Count})"
                : $"Mist checkpoint ({moves.Count})";
            var payload = RecordBuilder.SpatialBatch(
                session.ProjectId!,
                recordId,
                predecessor!,
                moves,
                Array.Empty<RecordBuilder.SpatialCreatePayload>(),
                Array.Empty<string>(),
                Array.Empty<RecordBuilder.MaterialChangePayload>(),
                label,
                session.Actor,
                timeline: timeline);

            var resp = client.SubmitRecordAsync(session.ProjectId!, payload).GetAwaiter().GetResult();
            session.TimelineHead = string.IsNullOrEmpty(resp.TimelineHead) ? recordId : resp.TimelineHead;
            foreach (var move in moves)
            {
                foreach (var id in session.TrackedObjectIds.ToList())
                {
                    if (session.TryGetObject(id, out var st) && st.NodeId == move.NodeId)
                        session.UpdateMatrix(id, move.NewMatrix);
                }
            }

            if (session.MistLiveIsMutator
                && !string.IsNullOrEmpty(session.MistLiveSessionId)
                && !string.IsNullOrEmpty(session.MistLiveDocumentId))
            {
                try
                {
                    client.CheckpointLiveAsync(
                            session.ProjectId!,
                            session.MistLiveDocumentId!,
                            session.MistLiveSessionId!,
                            recordId,
                            timeline)
                        .GetAwaiter()
                        .GetResult();
                }
                catch
                {
                    // Core may not have checkpoint route yet on older deploys.
                }
            }

            Emit(observeSnapshot ? "mist.observe_snapshot" : "mist.checkpoint",
                session.ProjectId,
                session.MistLiveDocumentId ?? DocumentIdFor(doc),
                new Dictionary<string, object>
                {
                    ["record_id"] = recordId,
                    ["move_count"] = moves.Count,
                    ["timeline_id"] = timeline,
                });

            return observeSnapshot
                ? $"Snapshot-fork {Short(recordId)} on {timeline} ({moves.Count} pose(s))"
                : $"Checkpoint {Short(recordId)} on {timeline} ({moves.Count} move(s))";
        }
        catch (Exception ex)
        {
            return observeSnapshot
                ? $"Snapshot-fork failed: {ex.Message}"
                : $"Checkpoint failed: {ex.Message}";
        }
    }

    public static string LeaveLive(OooHttpClient client, DocumentSession session, bool endSession)
    {
        if (string.IsNullOrEmpty(session.ProjectId)
            || string.IsNullOrEmpty(session.MistLiveSessionId)
            || string.IsNullOrEmpty(session.MistLiveDocumentId))
            return "No active live session.";

        try
        {
            var sessionId = session.MistLiveSessionId!;
            var documentId = session.MistLiveDocumentId!;
            MistLiveSocket.Stop();
            MistLiveKeepAlive.Stop();
            client.LeaveLiveAsync(
                    session.ProjectId!,
                    documentId,
                    sessionId,
                    endSession)
                .GetAwaiter()
                .GetResult();
            Emit("mist.live_leave", session.ProjectId, documentId, new Dictionary<string, object>
            {
                ["end_session"] = endSession,
                ["session_id"] = sessionId,
            });
            session.MistLiveSessionId = null;
            session.MistLiveDocumentId = null;
            session.MistLiveLastSeq = 0;
            session.MistLiveIsMutator = false;
            return endSession ? "Live session ended." : "Left live session.";
        }
        catch (Exception ex)
        {
            return $"Leave live failed: {ex.Message}";
        }
    }

    /// <summary>True when a live session is open (promote/main marriage should warn).</summary>
    public static bool HasOpenLive(DocumentSession session) =>
        !string.IsNullOrEmpty(session.MistLiveSessionId);

    /// <summary>Clear local live state after remote eject / revoked grant (V7).</summary>
    public static void ClearLocalLive(DocumentSession session, string reason)
    {
        MistLiveSocket.Stop();
        MistLiveKeepAlive.Stop();
        session.MistLiveSessionId = null;
        session.MistLiveDocumentId = null;
        session.MistLiveLastSeq = 0;
        session.MistLiveIsMutator = false;
        RhinoApp.WriteLine($"OOO Mist: left live ({reason})");
    }

    private static void Emit(
        string eventName,
        string? vaultId,
        string? documentId,
        Dictionary<string, object>? extra = null)
    {
        var props = new Dictionary<string, object>();
        if (!string.IsNullOrEmpty(vaultId)) props["vault_id"] = vaultId!;
        if (!string.IsNullOrEmpty(documentId)) props["document_id"] = documentId!;
        // Never attach mesh / geometry hashes beyond content-address ids already in channel names.
        if (extra is not null)
        {
            foreach (var kv in extra)
                props[kv.Key] = kv.Value;
        }
        EsiPlatformClient.EmitFireAndForget(eventName, props);
    }

    private static string Short(string id) =>
        id.Length <= 10 ? id : id.Substring(0, 8) + "...";
}
