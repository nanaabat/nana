using System;
using System.Collections.Generic;
using System.Linq;
using Ooo.Client;
using Rhino;
using Rhino.Commands;
using Rhino.DocObjects;
using Rhino.Geometry;

namespace Ooo.Rhino;

/// <summary>
/// MVP 1A/1B — capture spatial transforms by observing Rhino world state,
/// batching multi-select into one atomic record per transform moment.
/// </summary>
public static class CaptureService
{
    // Only OUR OWN tooling is skipped (anything starting with "Ooo") — capturing it would create a
    // feedback loop. Everything else, INCLUDING Undo/Redo, is captured by observing the net document
    // change. Undo/Redo must be captured: otherwise the document silently diverges from the timeline
    // (an undone Delete leaves the object in the doc but "removed" in history), and the next edit then
    // diffs against a stale baseline and writes a corrupted record. Our own Land runs are guarded by
    // session.SuppressCapture, so their internal undo records are never captured here.
    private const double MoveEpsilon = 1e-6; // below this, a "move" is numerical jitter, not a real edit.

    /// <summary>
    /// Past-edit batches deferred off EndCommand so the Time Machine dialog cannot vanish
    /// inside Rhino's nested-command window.
    /// </summary>
    private sealed class PendingPastEditBatch
    {
        public uint DocSerial;
        public string CommandName = "";
        public string LandedRecordId = "";
        public string? LandedRecordLabel;
        public string? PastEditBaseRecordId;
        public string? PastEditBaseLabel;
        public bool HistoryPreviewActive;
        public List<RecordBuilder.SpatialMovePayload> Moves = new();
        public List<RecordBuilder.SpatialCreatePayload> Creates = new();
        public List<Guid> CreatedGuids = new();
        public List<Guid> RevivedGuids = new();
        public List<string> RemovedNodeIds = new();
        public List<Guid> RemovedGuids = new();
        public List<RecordBuilder.MaterialChangePayload> Materials = new();
        public List<RecordBuilder.GeometryModifyPayload> Modifies = new();
        public List<string> Labels = new();
    }

    private static PendingPastEditBatch? _pendingPastEdit;
    private static bool _pastEditIdleHooked;

    /// <summary>True while a Time Machine choice is queued or showing.</summary>
    internal static bool HasPendingPastEdit => _pendingPastEdit is not null;

    /// <summary>Drop a queued Time Machine batch (Seal / Return to latest / tip resume).</summary>
    internal static void CancelPendingPastEdit(string reason = "cancelled")
    {
        if (_pendingPastEdit is null) return;
        _pendingPastEdit = null;
        if (_pastEditIdleHooked)
        {
            RhinoApp.Idle -= OnIdleFlushPastEdit;
            _pastEditIdleHooked = false;
        }
        OooLog.Line($"OOO: Time Machine prompt cleared ({reason}).");
    }

    private static bool ShouldSkipCommand(string? commandName)
    {
        if (string.IsNullOrWhiteSpace(commandName)) return false;
        return commandName.StartsWith("Ooo", StringComparison.OrdinalIgnoreCase)
               || DoodUserCommands.CapturesNothing(commandName);
    }

    /// <summary>
    /// Rhino grips are transient editing handles owned by a durable curve, surface, or cage. They appear
    /// in <see cref="ObjectType.AnyObject"/> while PointsOn is active, but must never become timeline nodes.
    /// A moved grip is captured as a reshape of its owner instead (see <see cref="OnBeforeTransformObjects"/>).
    /// </summary>
    internal static bool IsDurableHistoryObject(RhinoObject? obj) =>
        obj is not null && IsDurableHistoryObjectType(obj.GetType());

    internal static bool IsDurableHistoryObjectType(Type? objectType) =>
        objectType is not null && !typeof(GripObject).IsAssignableFrom(objectType);

    private static bool IsUndoLike(string? commandName) =>
        !string.IsNullOrWhiteSpace(commandName)
        && commandName.IndexOf("Undo", StringComparison.OrdinalIgnoreCase) >= 0;

    private static bool IsClipboardNonEdit(string? commandName)
    {
        if (string.IsNullOrWhiteSpace(commandName)) return false;
        return commandName.Equals("CopyToClipboard", StringComparison.OrdinalIgnoreCase)
               || commandName.Equals("CutToClipboard", StringComparison.OrdinalIgnoreCase)
               || commandName.Equals("CopyToClipboardData", StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// Trim/Boolean/Split/Delete replace or consume geometry — only trust Rhino's ReplaceRhinoObject
    /// signal (ReshapeWatch), not a blanket pre-command survivor scan (that floods false reshapes).
    /// Delegates to <see cref="CapturePolicy"/> (bootstrap + learned + diff inference).
    /// </summary>
    private static bool TreatAsDestructive(string? commandName, int created, int removed, int moved) =>
        CapturePolicy.TreatAsDestructive(commandName, created, removed, moved);

    /// <summary>Draw/copy commands that birth new objects — never treat survivors as reshapes.</summary>
    private static bool TreatAsSpawn(string? commandName, int created, int removed, int moved) =>
        CapturePolicy.TreatAsSpawn(commandName, created, removed, moved);

    private static bool _hooked;

    public static void Initialize()
    {
        if (_hooked) return;
        Command.BeginCommand += OnBeginCommand;
        RhinoDoc.BeforeTransformObjects += OnBeforeTransformObjects;
        Command.EndCommand += OnEndCommand;
        _hooked = true;
    }

    public static void Shutdown()
    {
        if (!_hooked) return;
        Command.BeginCommand -= OnBeginCommand;
        RhinoDoc.BeforeTransformObjects -= OnBeforeTransformObjects;
        Command.EndCommand -= OnEndCommand;
        _hooked = false;
    }

    private static void OnBeginCommand(object? sender, CommandEventArgs e)
    {
        if (e.Document is null) return;
        var session = DocumentSession.ForDocument(e.Document.RuntimeSerialNumber);
        session.ActiveCommandName = e.CommandEnglishName;

        // AccessPaused = Core sync soft-pause. Keep local journal capture so Seal-after-first works.
        if (string.IsNullOrEmpty(session.ProjectId)) return;

        // Land preview is wrapped in a Rhino undo record; reverting it is navigation, not a user edit.
        if (IsUndoLike(e.CommandEnglishName) && session.ExpectLandUndoRevert)
        {
            session.SuppressCapture = true;
            session.ExpectLandUndoRevert = false;
        }
        else if (!ShouldSkipCommand(e.CommandEnglishName))
        {
            session.ExpectLandUndoRevert = false;
        }

        if (session.SuppressCapture) return;
        if (ShouldSkipCommand(e.CommandEnglishName)) return;

        // Click = Here overlay (never Lands). The first geometry command started from a clicked
        // past moment makes it Working here, before the pre-command snapshot (LazyLandOnEdit.Rule).
        if (session.CommandCaptureDepth == 0)
        {
            try { LazyLandOnEdit.TryApply(e.Document, session, e.CommandEnglishName); }
            catch (Exception ex) { OooLog.Debug($"OOO lazy Land skipped: {ex.Message}"); }
        }

        session.CommandCaptureDepth++;

        // Snapshot object ids only so EndCommand can detect creates. Do not Snapshot appearance
        // for every object here (was O(n) allocs per BeginCommand and unused - MaterialCapture
        // diffs session baselines for 1C). Modeling zero-lag: BeginCommand must stay cheap.
        var ids = new HashSet<Guid>();
        foreach (var obj in e.Document.Objects.GetObjectList(ObjectType.AnyObject))
        {
            if (obj.IsDeleted || !IsDurableHistoryObject(obj)) continue;
            ids.Add(obj.Id);
        }
        session.PreCommandObjectIds = ids;
        session.PreCommandAppearance = null;
    }

    private static void OnBeforeTransformObjects(object? sender, RhinoTransformObjectsEventArgs e)
    {
        if (e.ObjectCount == 0) return;

        var doc = ResolveDocument(sender, e);
        if (doc is null) return;

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(session.ProjectId) || session.SuppressCapture) return;
        if (OooRhinoPlugin.Instance.Client is null) return;
        if (string.IsNullOrEmpty(session.TimelineHead)) return;

        // Copy / Mirror-copy / Array: the transform applies to NEW duplicate objects, not the
        // source objects in e.Objects. The sources stay put, so they must NOT be recorded as moved.
        // The new duplicates are captured at EndCommand by the created-object diff (CollectCreatedObjects).
        if (e.ObjectsWillBeCopied) return;

        // A grip move changes the intrinsic shape of its owner; it is not a spatial move of the grip.
        // Queue the durable owner for the same hash/value comparison used by Fillet/Rebuild/etc.
        foreach (var grip in e.Objects.OfType<GripObject>())
        {
            if (grip.OwnerId == Guid.Empty) continue;
            if (!session.TryGetObject(grip.OwnerId, out var owner) || string.IsNullOrEmpty(owner.NodeId))
                continue;
            session.ReshapeWatch.Add(grip.OwnerId);
        }

        var items = e.Objects
            .Where(o => o is not null && !o.IsDeleted && IsDurableHistoryObject(o))
            .Select(o => (o!.Id, Label: o.Name ?? o.ShortDescription(false)))
            .ToArray();
        if (items.Length == 0) return;

        session.PendingTransform = e.Transform;
        session.PendingTransformItems = items;
        session.PendingPreTransformMatrices ??= new Dictionary<Guid, double[]>();

        foreach (var o in e.Objects)
        {
            if (o is null || o.IsDeleted || !IsDurableHistoryObject(o)) continue;

            if (!session.HasGenesisSnapshot(o.Id) && o.Geometry is not null)
                session.EnsureGenesisSnapshot(o.Id, o.Geometry, TransformMatrix.Identity());

            session.PendingPreTransformMatrices[o.Id] = CapturePreMatrix(session, o);
        }
    }

    /// <summary>Rhino commands that un-hide every hidden object, Echo warm sets included.</summary>
    private static bool IsShowLike(string? commandName) =>
        string.Equals(commandName, "Show", StringComparison.OrdinalIgnoreCase)
        || string.Equals(commandName, "ShowSelected", StringComparison.OrdinalIgnoreCase);

    private static void OnEndCommand(object? sender, CommandEventArgs e)
    {
        var doc = e.Document;
        if (doc is null) return;

        // Show / ShowSelected reveal hidden Echo cache duplicates (and parked Working during a
        // scrub). Re-hide them before anything else so the canvas never layers Moments.
        if (IsShowLike(e.CommandEnglishName) && e.CommandResult == Result.Success)
        {
            try { SealGeometryCache.ReassertEchoStage(doc); }
            catch (Exception ex) { OooLog.Debug($"OOO Echo stage reassert skipped: {ex.Message}"); }
        }

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        // AccessPaused must not stop local capture (Seal UI hard lock / Seal-after-first).
        if (session.SuppressCapture) return;
        if (OooRhinoPlugin.Instance.Client is null) return;

        try
        {
            if (e.CommandResult != Result.Success)
            {
                session.ClearPendingCapture();
                return;
            }

            if (ShouldSkipCommand(e.CommandEnglishName))
                return;

            if (string.IsNullOrEmpty(session.ProjectId))
            {
                if (!ConnectPromptService.TryEnsureConnected(doc, e.CommandEnglishName))
                    return;
                session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
                if (string.IsNullOrEmpty(session.ProjectId)) return;
            }

            // Undo/Redo while scrubbing / past-viewing undoes preview navigation - never a new moment.
            // Also skip when any Echo cache objects exist (hidden warm or active) - Undo can revive
            // them as false creates and bake into Seals (Undo (87 objects) pollution).
            if (IsUndoLike(e.CommandEnglishName)
                && (session.HistoryPreviewActive
                    || SealGeometryCache.HasActiveCache()
                    || SealGeometryCache.AnyCacheObjectsInDoc(doc)
                    || (!string.IsNullOrEmpty(session.ViewingRecordId)
                        && !string.IsNullOrEmpty(session.TimelineHead)
                        && !string.Equals(
                            session.ViewingRecordId, session.TimelineHead, StringComparison.Ordinal))))
            {
                OooLog.Line(
                    "OOO: Undo during Echo preview/cache - not recorded as a History moment.");
                return;
            }

            // Every Rhino geometry command: never vault-probe Core on EndCommand.
            if (!VaultReachability.AllowCaptureWithoutNetwork(session))
            {
                session.ClearPendingCapture();
                return;
            }

            var commandName = e.CommandEnglishName;
            var moves = new List<RecordBuilder.SpatialMovePayload>();
            var labels = new List<string>();
            var movedGuids = new HashSet<Guid>();
            // Post-command logical pose per moved object. The session matrix is only advanced in
            // SubmitBatch, so the reshape check below must read the NEW pose from here, not from
            // the stale session state (see PoseBeforeShapeRule).
            var postMatrices = new Dictionary<Guid, double[]>();

            // 1. Existing objects transformed in this moment (Move/Rotate/Scale/Gumball, multi-select).
            //    Prefer Rhino's BeforeTransformObjects signal; otherwise observe world-state changes.
            //    Both paths are command-agnostic — the command name is only ever used as a label.
            if (session.PendingTransformItems is { Length: > 0 })
                CollectPendingMoves(doc, session, commandName, moves, labels, movedGuids, postMatrices);

            if (moves.Count == 0)
                CollectObservedMoves(doc, session, moves, labels, movedGuids, postMatrices);

            // 2. Newly created objects in this moment (Copy, Mirror-copy, drawn lines, Paste, Array),
            //    plus revived objects — ones previously removed that reappear (e.g. Undo of a Delete
            //    or Boolean). Revived objects keep their original birth record; only their death is undone.
            var creates = new List<RecordBuilder.SpatialCreatePayload>();
            var createdGuids = new List<Guid>();
            var revivedGuids = new List<Guid>();
            CollectCreatedObjects(doc, session, movedGuids, creates, createdGuids, revivedGuids, labels);

            // 3. Objects consumed/deleted in this moment (Boolean, Trim, Split, Union, Delete).
            var removedNodeIds = new List<string>();
            var removedGuids = new List<Guid>();
            CollectRemovedObjects(doc, session, removedNodeIds, removedGuids, labels);

            // 4. Appearance changes on existing objects (panel/layer edits) plus create-time look for
            //    new objects in this command. Pool blobs are geometry-only — color/material live in the
            //    timeline material channel (MVP 1C).
            var materials = new List<RecordBuilder.MaterialChangePayload>();
            var client = OooRhinoPlugin.Instance.Client!;
            // Created objects already contribute a geometry label; initial
            // appearance is another payload channel for the same objects.
            MaterialCaptureService.CollectInitialAppearanceForCreates(
                doc, session, client, creates, createdGuids, materials);
            var appearanceCandidates = session.TrackedObjectIds.ToList();
            MaterialCaptureService.CollectAppearanceChanges(doc, session, appearanceCandidates, materials, labels);
            MaterialCaptureService.CollectRenderMaterialChanges(doc, session, client, appearanceCandidates, materials, labels);
            MaterialCaptureService.CollectLayerChanges(doc, session, client, appearanceCandidates, materials, labels);

            // 5. In-place geometry reshapes (1D): Fillet, Offset, control-point edits — same GUID,
            //    new shape. Trust Rhino's ReplaceRhinoObject signal; scanning every survivor makes
            //    selection and other non-modeling commands compare volatile File3dm byte hashes.
            var modifies = new List<RecordBuilder.GeometryModifyPayload>();
            var reshapeCandidates = new HashSet<Guid>();
            var createdSet = new HashSet<Guid>(createdGuids);
            createdSet.UnionWith(revivedGuids);

            var createdCount = creates.Count;
            var removedCount = removedNodeIds.Count;
            var movedCount = moves.Count;

            if (TreatAsDestructive(commandName, createdCount, removedCount, movedCount))
            {
                session.ReshapeWatch.Clear();
            }
            else if (TreatAsSpawn(commandName, createdCount, removedCount, movedCount))
            {
                session.ReshapeWatch.Clear();
            }
            else if (session.ReshapeWatch.Count > 0)
            {
                foreach (var id in session.ReshapeWatch)
                {
                    if (removedGuids.Contains(id) || createdSet.Contains(id)) continue;
                    reshapeCandidates.Add(id);
                }
                session.ReshapeWatch.Clear();
            }

            if (reshapeCandidates.Count > 0)
                CollectReshapes(doc, session, client, reshapeCandidates, modifies, labels, postMatrices);

            // Trim/Boolean/Split: survivors keep their node id but get new pool geometry — must write
            // geometry.modified or Land replays pre-op shapes (rectangle edges + full circles).
            if (TreatAsDestructive(commandName, createdCount, removedCount, movedCount))
                CollectSurvivorGeometryAfterDestructive(
                    doc, session, client, removedGuids, createdSet, modifies, labels);

            if (moves.Count == 0 && creates.Count == 0 && removedNodeIds.Count == 0
                && materials.Count == 0 && modifies.Count == 0)
            {
                if (session.PendingTransformItems is { Length: > 0 })
                {
                    OooLog.Line(
                        "OOO: transform not captured — no geometry change detected (cancelled or zero distance).");
                }
                return;
            }

            // Undo that suddenly "creates" a huge burst is almost always Echo-cache pollution.
            if (IsUndoLike(commandName) && creates.Count > 16)
            {
                OooLog.Line(
                    $"OOO: skipped Undo capture - {creates.Count} creates looks like cache pollution, not a user edit.");
                return;
            }

            // Clipboard copy/cut must not invent remove/reshape moments (false tip races Paste).
            if (IsClipboardNonEdit(commandName) && creates.Count == 0 && moves.Count == 0)
            {
                OooLog.Line(
                    "OOO: clipboard copy/cut left the model unchanged - not recorded as a History moment.");
                return;
            }

            // Past-edit: no Idle GetOption popup. SubmitBatch → ResolveWriteTarget uses
            // PendingPastEditMode when StayOnMain / BranchMerge / BranchExplore was typed;
            // otherwise tip-appends (Time Machine off until Seal/Moments are solid).
            var recorded = SubmitBatch(
                doc, session, commandName, moves, creates, createdGuids, revivedGuids,
                removedNodeIds, removedGuids, materials, modifies, labels);
            if (recorded)
            {
                // The canvas the user just edited is the new tip (DocumentSession.CanvasTruthRule).
                session.SetCanvasWorking(session.TimelineHead);
            }
        }
        catch (Exception ex)
        {
            VaultReachability.HandleCaptureFailure(doc, session, ex);
        }
        finally
        {
            session.ClearPendingCapture();
            if (session.CommandCaptureDepth > 0)
                session.CommandCaptureDepth--;
        }
    }

    private static void OnIdleFlushPastEdit(object? sender, EventArgs e)
    {
        if (_pendingPastEdit is null)
        {
            if (_pastEditIdleHooked)
            {
                RhinoApp.Idle -= OnIdleFlushPastEdit;
                _pastEditIdleHooked = false;
            }
            return;
        }

        var waitDoc = RhinoDoc.FromRuntimeSerialNumber(_pendingPastEdit.DocSerial) ?? RhinoDoc.ActiveDoc;
        if (waitDoc is not null)
        {
            var waitSession = DocumentSession.ForDocument(waitDoc.RuntimeSerialNumber);
            // Never steal the command line mid-Rectangle / Extrude.
            if (waitSession.CommandCaptureDepth > 0)
                return;
        }

        RhinoApp.Idle -= OnIdleFlushPastEdit;
        _pastEditIdleHooked = false;

        var pending = _pendingPastEdit;
        _pendingPastEdit = null;

        var doc = RhinoDoc.FromRuntimeSerialNumber(pending.DocSerial) ?? RhinoDoc.ActiveDoc;
        if (doc is null)
        {
            OooLog.Line("OOO: Time Machine edit dropped (document closed).");
            return;
        }

        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (string.IsNullOrEmpty(session.ProjectId) || OooRhinoPlugin.Instance.Client is null)
        {
            OooLog.Line("OOO: Time Machine edit dropped (not connected).");
            return;
        }

        // Re-check: Seal / Return-to-latest may have cleared past sticky on Idle.
        if (!BranchService.IsEditingPast(session, OooRhinoPlugin.Instance.Client))
        {
            // Submit as ordinary tip append (no Time Machine prompt).
            try
            {
                session.HistoryPreviewActive = false;
                session.LandedRecordId = null;
                session.LandedRecordLabel = null;
                session.ClearPastEditBase();
                var recorded = SubmitBatch(
                    doc,
                    session,
                    pending.CommandName,
                    pending.Moves,
                    pending.Creates,
                    pending.CreatedGuids,
                    pending.RevivedGuids,
                    pending.RemovedNodeIds,
                    pending.RemovedGuids,
                    pending.Materials,
                    pending.Modifies,
                    pending.Labels);
                if (recorded && !string.IsNullOrEmpty(session.TimelineHead))
                    session.SetCanvasWorking(session.TimelineHead);
            }
            catch (Exception ex)
            {
                VaultReachability.HandleCaptureFailure(doc, session, ex);
            }
            return;
        }

        // Restore sticky past-edit base before the prompt.
        if (!string.IsNullOrEmpty(pending.PastEditBaseRecordId))
            session.SetPastEditBase(pending.PastEditBaseRecordId!, pending.PastEditBaseLabel);
        if (!string.IsNullOrEmpty(pending.LandedRecordId))
        {
            session.LandedRecordId = pending.LandedRecordId;
            session.LandedRecordLabel = pending.LandedRecordLabel;
        }
        session.HistoryPreviewActive = pending.HistoryPreviewActive;

        try
        {
            var recorded = SubmitBatch(
                doc,
                session,
                pending.CommandName,
                pending.Moves,
                pending.Creates,
                pending.CreatedGuids,
                pending.RevivedGuids,
                pending.RemovedNodeIds,
                pending.RemovedGuids,
                pending.Materials,
                pending.Modifies,
                pending.Labels);
            if (recorded)
                session.SetCanvasWorking(session.TimelineHead);
        }
        catch (Exception ex)
        {
            VaultReachability.HandleCaptureFailure(doc, session, ex);
            OooLog.Line($"OOO: Time Machine submit failed: {ex.Message}");
        }
    }

    private static RhinoDoc? ResolveDocument(object? sender, RhinoTransformObjectsEventArgs e)
    {
        if (sender is RhinoDoc senderDoc) return senderDoc;
        var fromObject = e.Objects?.FirstOrDefault(o => o is not null)?.Document;
        return fromObject ?? RhinoDoc.ActiveDoc;
    }

    private static double[] CapturePreMatrix(DocumentSession session, RhinoObject obj) =>
        ObjectRegistry.ObservedLogicalMatrix(session, obj);

    /// <summary>Logical post-transform from Rhino observation (not command composition alone).</summary>
    private static double[] CapturePostMatrix(
        RhinoObject obj,
        DocumentSession session,
        double[] oldMatrix,
        Transform commandTransform)
    {
        if (obj is InstanceObject)
            return RhinoTransformUtil.ObjectWorldMatrix(obj);

        if (obj.GetDynamicTransform(out var xf) && !RhinoTransformUtil.IsIdentityTransform(xf))
            return RhinoTransformUtil.ToMatrix(xf);

        var oldXf = RhinoTransformUtil.FromMatrix(oldMatrix);
        var newXf = commandTransform * oldXf;
        return RhinoTransformUtil.ToMatrix(newXf);
    }

    /// <summary>Post-command observation for gumball / UI paths (includes baked-geometry bbox delta).</summary>
    private static double[] CaptureObservedPostMatrix(
        RhinoObject obj,
        DocumentSession session,
        double[] oldMatrix)
    {
        var observed = CapturePostMatrix(obj, session, oldMatrix, Transform.Identity);
        if (!TransformMatrix.Equals(observed, oldMatrix))
            return observed;

        if (!session.TryGetGenesisSnapshot(obj.Id, out var genesis))
            return oldMatrix;

        var posed = genesis.Geometry.Duplicate();
        posed.Transform(RhinoTransformUtil.FromMatrix(oldMatrix));
        var beforeBox = posed.GetBoundingBox(true);
        var afterBox = obj.Geometry.GetBoundingBox(true);
        if (!beforeBox.IsValid || !afterBox.IsValid)
            return oldMatrix;

        const double eps = 1e-9;
        var beforeSize = (beforeBox.Max - beforeBox.Min).Length;
        var afterSize = (afterBox.Max - afterBox.Min).Length;
        if (beforeBox.Center.DistanceTo(afterBox.Center) < eps
            && Math.Abs(beforeSize - afterSize) < eps)
            return oldMatrix;

        var delta = Transform.Translation(afterBox.Center - beforeBox.Center);
        return RhinoTransformUtil.ToMatrix(delta * RhinoTransformUtil.FromMatrix(oldMatrix));
    }

    /// <summary>Gumball / UI transforms that skip BeforeTransformObjects — diff session vs Rhino.</summary>
    private static void CollectObservedMoves(
        RhinoDoc doc,
        DocumentSession session,
        List<RecordBuilder.SpatialMovePayload> moves,
        List<string> labels,
        HashSet<Guid> movedGuids,
        Dictionary<Guid, double[]>? postMatrices = null)
    {
        foreach (var id in session.TrackedObjectIds.ToList())
        {
            // A grip edit changes the owner's intrinsic geometry. Its bounding-box center can move
            // even though the owner has not been spatially translated. ReshapeWatch is populated
            // before this fallback scan and consumed later by CollectReshapes, so do not infer a
            // second, false move for the same durable object.
            if (!ShouldInferObservedMove(session.ReshapeWatch.Contains(id))) continue;

            var obj = doc.Objects.FindId(id);
            if (obj is null || obj.IsDeleted) continue;
            if (SealGeometryCache.IsCacheObject(obj)) continue;

            if (!session.TryGetObject(id, out var state)) continue;
            if (string.IsNullOrEmpty(state.NodeId)) continue;

            var oldMatrix = (double[])state.Matrix.Clone();
            var newMatrix = CaptureObservedPostMatrix(obj, session, oldMatrix);

            if (TransformMatrix.Equals(oldMatrix, newMatrix, MoveEpsilon)) continue;

            moves.Add(new RecordBuilder.SpatialMovePayload(state.NodeId, oldMatrix, newMatrix));
            labels.Add(obj.Name ?? obj.ShortDescription(false));
            movedGuids.Add(id);
            if (postMatrices is not null) postMatrices[id] = newMatrix;
        }
    }

    internal static bool ShouldInferObservedMove(bool hasPendingIntrinsicReshape) =>
        !hasPendingIntrinsicReshape;

    /// <summary>Existing objects transformed via BeforeTransformObjects (Move/Rotate/Scale, multi-select).</summary>
    private static void CollectPendingMoves(
        RhinoDoc doc,
        DocumentSession session,
        string commandName,
        List<RecordBuilder.SpatialMovePayload> moves,
        List<string> labels,
        HashSet<Guid> movedGuids,
        Dictionary<Guid, double[]>? postMatrices = null)
    {
        if (session.PendingTransformItems is not { Length: > 0 } pending)
            return;
        if (string.IsNullOrEmpty(session.TimelineHead))
        {
            OooLog.Line("OOO: no timeline head — Connect (dc) first.");
            return;
        }

        var projectId = session.ProjectId!;
        var client = OooRhinoPlugin.Instance.Client!;
        var commandTransform = session.PendingTransform ?? Transform.Identity;

        foreach (var (id, label) in pending)
        {
            var obj = doc.Objects.FindId(id);
            if (obj is null || obj.IsDeleted) continue;
            if (SealGeometryCache.IsCacheObject(obj)) continue;

            if (!session.HasGenesisSnapshot(id) && obj.Geometry is not null)
                session.EnsureGenesisSnapshot(id, obj.Geometry, TransformMatrix.Identity());

            var oldMatrix = session.PendingPreTransformMatrices?.TryGetValue(id, out var snap) == true
                ? snap
                : CapturePreMatrix(session, obj);

            var newMatrix = CapturePostMatrix(obj, session, oldMatrix, commandTransform);

            if (TransformMatrix.Equals(oldMatrix, newMatrix, MoveEpsilon))
                continue;

            if (!session.TryGetObject(id, out var state))
            {
                var resolved = OfflineNodeResolve.Resolve(client, projectId, RecordBuilder.NativeRef(id));
                session.SetObject(id, resolved.NodeId, oldMatrix);
                if (!session.TryGetObject(id, out state)) continue;
            }

            if (string.IsNullOrEmpty(state.NodeId)) continue;

            moves.Add(new RecordBuilder.SpatialMovePayload(state.NodeId, oldMatrix, newMatrix));
            labels.Add(label);
            movedGuids.Add(id);
            if (postMatrices is not null) postMatrices[id] = newMatrix;
        }
    }

    /// <summary>
    /// Objects added to the document during this command but not already moved/tracked — i.e.
    /// Copy, Mirror-copy, Paste, Array, drawn lines/curves. These are born at the new record.
    /// </summary>
    private static void CollectCreatedObjects(
        RhinoDoc doc,
        DocumentSession session,
        HashSet<Guid> movedGuids,
        List<RecordBuilder.SpatialCreatePayload> creates,
        List<Guid> createdGuids,
        List<Guid> revivedGuids,
        List<string> labels)
    {
        if (session.PreCommandObjectIds is not { } before) return;

        var projectId = session.ProjectId!;
        var client = OooRhinoPlugin.Instance.Client!;

        foreach (var obj in doc.Objects.GetObjectList(ObjectType.AnyObject))
        {
            if (obj.IsDeleted || obj.Geometry is null || !IsDurableHistoryObject(obj)) continue;
            // Echo warm/cache duplicates are not modeling births (were recorded as creates → Seal doubles).
            if (SealGeometryCache.IsCacheObject(obj)) continue;

            var id = obj.Id;
            if (movedGuids.Contains(id)) continue;    // already captured as a move

            var tracked = session.TryGetObject(id, out _);
            var revived = tracked && session.HasRemovedRecord(id); // was dead, now back (Undo of delete/boolean)

            if (before.Contains(id) && !revived) continue; // existed before the command and still alive
            if (tracked && !revived) continue;             // already tracked and alive — not new

            var resolved = OfflineNodeResolve.Resolve(client, projectId, RecordBuilder.NativeRef(id));
            if (string.IsNullOrEmpty(resolved.NodeId)) continue;

            var matrix = ObjectRegistry.ObservedLogicalMatrix(session, obj);
            var geometryRef = PersistGenesisGeometry(doc, session, client, projectId, obj, matrix);
            // Fingerprint now so SeedGeometryShape / ground-truth skip a second Dup+Serialize.
            if (geometryRef is not null)
            {
                session.SetGeomShape(resolved.NodeId, geometryRef.ContentHash);
                session.SetLastGeomRef(resolved.NodeId, geometryRef);
            }

            creates.Add(new RecordBuilder.SpatialCreatePayload(
                resolved.NodeId,
                KindFor(obj),
                GeometricClassFor(obj),
                matrix,
                geometryRef));

            if (revived)
                revivedGuids.Add(id);
            else
                createdGuids.Add(id);

            labels.Add(obj.Name ?? obj.ShortDescription(false));
        }
    }

    /// <summary>
    /// Persist identity-pose geometry to the local pool immediately; Core upload is background.
    /// Local bytes keep OooRecover working even when hosted Core wipes the pool.
    /// </summary>
    private static RecordBuilder.GeometryRefPayload? PersistGenesisGeometry(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string projectId,
        RhinoObject obj,
        double[] matrix)
    {
        try
        {
            // MEMORY #6: block instances persist definition geometry once (shared by content hash).
            if (obj is InstanceObject inst)
            {
                var idef = inst.InstanceDefinition;
                if (idef is null) return null;
                var blockBytes = BlockDefinitionBlob.Serialize(doc, idef);
                if (blockBytes is null || blockBytes.Length == 0) return null;

                // Local pool first; Core upload behind the scenes (never block Extrude / Move).
                var blockHash = CorePoolUpload.PutLocalAndUploadAsync(client, projectId, blockBytes);

                var box = inst.Geometry?.GetBoundingBox(true) ?? BoundingBox.Empty;
                var min = box.IsValid ? new[] { box.Min.X, box.Min.Y, box.Min.Z } : new[] { 0.0, 0.0, 0.0 };
                var max = box.IsValid ? new[] { box.Max.X, box.Max.Y, box.Max.Z } : new[] { 0.0, 0.0, 0.0 };
                return new RecordBuilder.GeometryRefPayload(
                    blockHash,
                    BlockDefinitionBlob.Format,
                    blockBytes.Length,
                    min,
                    max,
                    doc.ModelAbsoluteTolerance);
            }

            var genesisGeo = obj.Geometry!.Duplicate();
            if (RhinoTransformUtil.FromMatrix(matrix).TryGetInverse(out var inv))
                genesisGeo.Transform(inv);

            var bytes = RhinoGeometryBlob.Serialize(genesisGeo, AppearanceState.ForGeometryPool(obj.Attributes));
            if (bytes is null || bytes.Length == 0) return null;

            // Local pool first; Core upload behind the scenes (never block Extrude / Move).
            var contentHash = CorePoolUpload.PutLocalAndUploadAsync(client, projectId, bytes);

            var bbox = genesisGeo.GetBoundingBox(true);
            var bmin = bbox.IsValid ? new[] { bbox.Min.X, bbox.Min.Y, bbox.Min.Z } : new[] { 0.0, 0.0, 0.0 };
            var bmax = bbox.IsValid ? new[] { bbox.Max.X, bbox.Max.Y, bbox.Max.Z } : new[] { 0.0, 0.0, 0.0 };

            return new RecordBuilder.GeometryRefPayload(
                contentHash,
                RhinoGeometryBlob.Format,
                bytes.Length,
                bmin,
                bmax,
                doc.ModelAbsoluteTolerance);
        }
        catch (Exception ex)
        {
            OooLog.Line($"OOO: genesis geometry not persisted ({ex.Message}); using in-memory snapshot.");
            return null;
        }
    }

    /// <summary>
    /// Identity-pose geometry bytes for an object (its shape with any logical transform removed).
    /// <paramref name="poseOverride"/> is the post-command matrix for an object moved in this same
    /// command; the session matrix still holds the pre-move pose until SubmitBatch.
    /// </summary>
    private static byte[]? IdentityPoseBytes(
        DocumentSession session,
        RhinoObject obj,
        out GeometryBase? identityGeo,
        double[]? poseOverride = null)
    {
        identityGeo = null;
        if (obj.Geometry is null) return null;
        var matrix = poseOverride is { Length: 16 }
            ? poseOverride
            : ObjectRegistry.ObservedLogicalMatrix(session, obj);
        var geo = IdentityPoseGeometry(obj.Geometry, matrix);
        var bytes = RhinoGeometryBlob.Serialize(geo, AppearanceState.ForGeometryPool(obj.Attributes));
        if (bytes is null || bytes.Length == 0) return null;
        identityGeo = geo;
        return bytes;
    }

    /// <summary>World geometry with the given logical pose stripped (genesis frame).</summary>
    internal static GeometryBase IdentityPoseGeometry(GeometryBase world, double[] pose)
    {
        var geo = world.Duplicate();
        if (RhinoTransformUtil.FromMatrix(pose).TryGetInverse(out var inv))
            geo.Transform(inv);
        return geo;
    }

    /// <summary>
    /// OooSelfTest: a Move / Rotate compared at its post pose is NOT a shape change; compared at the
    /// stale pre pose it looks like one (the bug). No RhinoDoc required.
    /// </summary>
    internal static bool SelfTestMovedObjectIsNotReshape(out string detail)
    {
        detail = "";
        try
        {
            var genesis = new Box(Plane.WorldXY, new Interval(0, 10), new Interval(0, 5), new Interval(0, 3))
                .ToBrep();
            var pre = TransformMatrix.Identity();

            // Move 20 along X, then a 90° turn about Z at (30, 0, 0): both pure poses.
            var move = Transform.Translation(20, 0, 0);
            var turn = Transform.Rotation(Math.PI / 2, Vector3d.ZAxis, new Point3d(30, 0, 0));
            var post = RhinoTransformUtil.ToMatrix(turn * move);

            var world = genesis.DuplicateBrep();
            world.Transform(turn * move);

            var atPost = IdentityPoseGeometry(world, post);
            var atStale = IdentityPoseGeometry(world, pre);

            var samePost = GeometryBase.GeometryEquals(genesis, atPost);
            var sameStale = GeometryBase.GeometryEquals(genesis, atStale);
            if (!samePost)
            {
                detail = "post-pose strip did not return the genesis shape";
                return false;
            }
            if (sameStale)
            {
                detail = "stale-pose strip unexpectedly matched (test not exercising the bug)";
                return false;
            }

            // Real reshape at the post pose is still caught: lengthen the box after the move.
            var longer = new Box(Plane.WorldXY, new Interval(0, 14), new Interval(0, 5), new Interval(0, 3))
                .ToBrep();
            longer.Transform(turn * move);
            var reshapedAtPost = IdentityPoseGeometry(longer, post);
            if (GeometryBase.GeometryEquals(genesis, reshapedAtPost))
            {
                detail = "real reshape hidden by post-pose strip";
                return false;
            }

            detail = "Move+Rotate at post pose == genesis; stale pose != genesis; real reshape still != genesis";
            return true;
        }
        catch (Exception ex)
        {
            detail = ex.Message;
            return false;
        }
    }

    /// <summary>
    /// Decide whether two pool hashes represent a real shape change. File3dm blobs contain archive and
    /// object metadata, so byte hashes can differ after reopen even when Rhino geometry is identical.
    /// Pure geometry equality is authoritative when the previous pool geometry is available.
    /// </summary>
    internal static bool IsShapeChange(
        string previousHash,
        string currentHash,
        GeometryBase? previousGeometry,
        GeometryBase currentGeometry)
    {
        if (string.Equals(previousHash, currentHash, StringComparison.Ordinal)) return false;
        if (previousGeometry is null || currentGeometry is null) return true;
        return !GeometryBase.GeometryEquals(previousGeometry, currentGeometry);
    }

    /// <summary>
    /// Resolve the prior content-addressed geometry for a semantic equality check. Capture runs on
    /// Rhino's UI thread, so this is deliberately cache/local-only and never waits on Core.
    /// </summary>
    private static GeometryBase? LoadPreviousShape(
        DocumentSession session,
        string projectId,
        string contentHash)
    {
        if (session.TryGetGenesisByHash(contentHash, out var cached))
            return cached.Duplicate();

        if (!LocalGeometryPool.TryGet(projectId, contentHash, out var bytes)
            || !LocalGeometryPool.MatchesHash(bytes, contentHash)
            || !RhinoGeometryBlob.TryDeserialize(bytes, out var geometry, out _)
            || geometry is null)
            return null;

        session.CacheGenesisByHash(contentHash, geometry);
        return geometry;
    }

    /// <summary>
    /// Seed the baseline geometry-shape fingerprint for a node and ensure its current shape blob is in the
    /// pool, so a later reshape can be detected AND the pre-reshape shape can still be rebuilt at old records.
    /// Best-effort; never blocks tracking.
    /// </summary>
    public static void SeedGeometryShape(
        RhinoDoc doc, DocumentSession session, OooHttpClient client, RhinoObject obj, string nodeId)
    {
        if (string.IsNullOrEmpty(nodeId) || session.TryGetGeomShape(nodeId, out _)) return;
        try
        {
            var bytes = IdentityPoseBytes(session, obj, out var geo);
            if (bytes is null || geo is null) return;

            var hash = CorePoolUpload.PutLocalAndUploadAsync(client, session.ProjectId!, bytes);

            var box = geo.GetBoundingBox(true);
            var min = box.IsValid ? new[] { box.Min.X, box.Min.Y, box.Min.Z } : new[] { 0.0, 0.0, 0.0 };
            var max = box.IsValid ? new[] { box.Max.X, box.Max.Y, box.Max.Z } : new[] { 0.0, 0.0, 0.0 };
            var geomRef = new RecordBuilder.GeometryRefPayload(
                hash, RhinoGeometryBlob.Format, bytes.Length, min, max, doc.ModelAbsoluteTolerance);

            session.SetGeomShape(nodeId, hash);
            session.SetLastGeomRef(nodeId, geomRef);
        }
        catch (Exception ex)
        {
            // Quiet: vault-missing 404s during Land preview were drowning the command line.
            OooLog.Debug($"OOO: geometry-shape baseline skipped for {nodeId} ({ex.Message}).");
        }
    }

    /// <summary>
    /// Drift recovery (1D): for each candidate whose geometry was REPLACED, decide if its SHAPE actually
    /// changed (vs a pure move) by comparing the identity-pose content hash to the last recorded one. On a
    /// real reshape, persist the new genesis blob and emit a geometry.modified delta so the new shape time-
    /// travels (old records keep the old blob). This is command-agnostic: it fires for any operation that
    /// replaced geometry — even one OOO has never seen — recovering it from the observed result.
    /// </summary>
    /// <summary>
    /// Pose before shape (hard rule). Rhino transforms an object by REPLACING it, so Move / Rotate /
    /// Scale1D / Gumball land in <see cref="DocumentSession.ReshapeWatch"/> like any other replace.
    /// The reshape check must strip the object's pose AFTER the command (the move's new matrix), not
    /// the stale session matrix. Reading the stale one turned every transform into a shape change:
    /// a new genesis blob already at the moved pose plus a spatial move to the same pose, so every
    /// rebuild (Moments scrub, Land, Esi viewer) applied the transform twice, and the next command
    /// compounded it (a 90° gumball turn came back as 180°; a Move came back doubled).
    /// </summary>
    internal const string PoseBeforeShapeRule =
        "A transformed object is compared at its post-command pose. Move/Rotate/Scale/Gumball never "
        + "emit geometry.modified unless the shape itself changed. Never record the same transform "
        + "as both a spatial move and a new genesis blob.";

    public static void CollectReshapes(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        IEnumerable<Guid> candidates,
        List<RecordBuilder.GeometryModifyPayload> modifies,
        List<string> labels,
        IReadOnlyDictionary<Guid, double[]>? postMatrices = null)
    {
        var projectId = session.ProjectId!;
        foreach (var id in candidates.Distinct())
        {
            var obj = doc.Objects.FindId(id);
            if (obj is null || obj.IsDeleted || obj.Geometry is null) continue;
            if (!session.TryGetObject(id, out var st) || string.IsNullOrEmpty(st.NodeId)) continue;
            var node = st.NodeId;

            double[]? postPose = null;
            if (postMatrices is not null && postMatrices.TryGetValue(id, out var moved))
                postPose = moved;

            var bytes = IdentityPoseBytes(session, obj, out var geo, postPose);
            if (bytes is null || geo is null) continue;
            var (hash, _) = OooHttpClient.PoolAddress(bytes);

            if (!session.TryGetGeomShape(node, out var prev))
            {
                // Never seen this node's shape before: seed fingerprint (local + background Core), don't emit.
                CorePoolUpload.PutLocalAndUploadAsync(client, projectId, bytes);
                session.SetGeomShape(node, hash);
                var seedBox = geo.GetBoundingBox(true);
                var seedMin = seedBox.IsValid
                    ? new[] { seedBox.Min.X, seedBox.Min.Y, seedBox.Min.Z }
                    : new[] { 0.0, 0.0, 0.0 };
                var seedMax = seedBox.IsValid
                    ? new[] { seedBox.Max.X, seedBox.Max.Y, seedBox.Max.Z }
                    : new[] { 0.0, 0.0, 0.0 };
                session.SetLastGeomRef(node, new RecordBuilder.GeometryRefPayload(
                    hash, RhinoGeometryBlob.Format, bytes.Length, seedMin, seedMax, doc.ModelAbsoluteTolerance));
                continue;
            }
            if (string.Equals(prev, hash, StringComparison.Ordinal)) continue; // moved/no-op, not reshaped

            using (var previousGeometry = LoadPreviousShape(session, projectId, prev))
            {
                if (!IsShapeChange(prev, hash, previousGeometry, geo))
                {
                    OooLog.Debug(
                        $"OOO: ignored File3dm hash drift for {node}; pure geometry is unchanged.");
                    continue;
                }
                if (postPose is not null && previousGeometry is null)
                {
                    // Moved this command and the prior shape is not on hand to compare: a transform
                    // is a pose change by definition. Never mint a second genesis for it.
                    OooLog.Debug($"OOO: {node} moved this command; shape kept (no prior blob to diff).");
                    continue;
                }
            }

            CorePoolUpload.PutLocalAndUploadAsync(client, projectId, bytes);
            var box = geo.GetBoundingBox(true);
            var min = box.IsValid ? new[] { box.Min.X, box.Min.Y, box.Min.Z } : new[] { 0.0, 0.0, 0.0 };
            var max = box.IsValid ? new[] { box.Max.X, box.Max.Y, box.Max.Z } : new[] { 0.0, 0.0, 0.0 };
            var newRef = new RecordBuilder.GeometryRefPayload(
                hash, RhinoGeometryBlob.Format, bytes.Length, min, max, doc.ModelAbsoluteTolerance);
            var oldRef = session.GetLastGeomRef(node) ?? newRef;

            modifies.Add(new RecordBuilder.GeometryModifyPayload(node, oldRef, newRef));
            labels.Add(obj.Name is { Length: > 0 } n ? n : "reshape");

            session.CacheGenesisByHash(hash, geo);
            session.SetGenesisSnapshot(id, geo, TransformMatrix.Identity());
            session.SetGeomShape(node, hash);
            session.SetLastGeomRef(node, newRef);
        }
    }

    /// <summary>
    /// Tracked objects that existed before the command but are gone after it — consumed/deleted by
    /// Boolean (Difference/Union/Intersection), Trim, Split, Delete, etc. Recorded as removed so they
    /// die at this record: Land shows them before it and drops them from here forward.
    /// </summary>
    private static void CollectRemovedObjects(
        RhinoDoc doc,
        DocumentSession session,
        List<string> removedNodeIds,
        List<Guid> removedGuids,
        List<string> labels)
    {
        if (session.PreCommandObjectIds is not { } before) return;

        foreach (var id in before)
        {
            if (!session.TryGetObject(id, out var state)) continue; // only tracked objects
            if (string.IsNullOrEmpty(state.NodeId)) continue;
            if (session.TryGetRemovedRecord(id, out _)) continue;   // already removed earlier

            var obj = doc.Objects.FindId(id);
            if (obj is not null && !obj.IsDeleted) continue;        // still present — not removed

            removedNodeIds.Add(state.NodeId);
            removedGuids.Add(id);
            labels.Add("(removed)");
        }

        // Trim/Boolean can consume tracked objects that were not in the pre-command snapshot.
        foreach (var id in session.TrackedObjectIds.ToList())
        {
            if (removedGuids.Contains(id)) continue;
            if (session.TryGetRemovedRecord(id, out _)) continue;
            if (!session.TryGetObject(id, out var state) || string.IsNullOrEmpty(state.NodeId)) continue;

            var obj = doc.Objects.FindId(id);
            if (obj is not null && !obj.IsDeleted) continue;

            removedNodeIds.Add(state.NodeId);
            removedGuids.Add(id);
            labels.Add("(removed)");
        }
    }

    /// <summary>
    /// After Trim/Boolean/Split, any tracked survivor whose shape changed needs geometry.modified
    /// so Core replay matches the post-op viewport (not create-time pool blobs).
    /// </summary>
    private static void CollectSurvivorGeometryAfterDestructive(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        List<Guid> removedGuids,
        HashSet<Guid> createdGuids,
        List<RecordBuilder.GeometryModifyPayload> modifies,
        List<string> labels)
    {
        var removed = new HashSet<Guid>(removedGuids);
        var candidates = new HashSet<Guid>();
        foreach (var id in session.TrackedObjectIds)
        {
            if (removed.Contains(id) || createdGuids.Contains(id)) continue;
            var obj = doc.Objects.FindId(id);
            if (obj is null || obj.IsDeleted || obj.Geometry is null) continue;
            candidates.Add(id);
        }

        if (candidates.Count == 0) return;
        CollectReshapes(doc, session, client, candidates, modifies, labels);
    }

    /// <summary>Returns false only on hard failure (cancel now records onto Working tip).</summary>
    private static bool SubmitBatch(
        RhinoDoc doc,
        DocumentSession session,
        string commandName,
        List<RecordBuilder.SpatialMovePayload> moves,
        List<RecordBuilder.SpatialCreatePayload> creates,
        List<Guid> createdGuids,
        List<Guid> revivedGuids,
        List<string> removedNodeIds,
        List<Guid> removedGuids,
        List<RecordBuilder.MaterialChangePayload> materials,
        List<RecordBuilder.GeometryModifyPayload> modifies,
        List<string> labels)
    {
        var projectId = session.ProjectId!;
        var client = OooRhinoPlugin.Instance.Client!;

        // Branch point: if we're editing an earlier moment, ask whether to fork (keeps the old timeline).
        var target = BranchService.ResolveWriteTarget(session, client);
        if (target is null)
        {
            // Should not happen: cancel returns a Working-tip WriteTarget.
            BranchService.ClearPastEditSticky(session);
            OooLog.Line("OOO: change not recorded - sticky cleared; edit again on Working tip.");
            return false;
        }
        session.TimelineId = target.Timeline;
        var head = TimelineRepair.EnsureCreatesBeforeRemove(
            doc, session, client, target.Predecessor, removedGuids);
        if (!string.Equals(head, target.Predecessor, StringComparison.Ordinal))
            session.TimelineHead = head;

        // Canvas truth: the delta above was measured against what is on screen. When that is a
        // past record (committed Land) and we append to the tip, extend the batch so Core's new
        // state equals the canvas (PastEditReconcile.Rule). Never guesses geometry.
        if (target.Mode == BranchService.PastEditMode.None
            && !string.IsNullOrEmpty(session.WorkingRecordId)
            && !string.IsNullOrEmpty(head)
            && !session.WorkingIs(head))
        {
            var rec = PastEditReconcile.ExtendFromSession(session, head, moves, removedNodeIds);
            if (rec.Applied)
            {
                OooLog.Line(
                    $"OOO: edit from {BranchService.ShortRecordId(session.WorkingRecordId!)} appended to tip - "
                    + $"reconciled {rec.Removed} removed, {rec.Reposed} re-posed"
                    + (rec.Unresolved > 0 ? $", {rec.Unresolved} need Land to verify" : "") + ".");
            }
            else
            {
                OooLog.Line(
                    $"OOO: edit from a past moment appended to tip without reconcile ({rec.Reason}). "
                    + "Land the tip afterwards to verify geometry.");
            }
        }

        var action = DescribeCommand(string.IsNullOrWhiteSpace(commandName) ? session.ActiveCommandName : commandName);

        var recordLabel = modifies.Count > 0 && moves.Count == 0 && creates.Count == 0
                          && removedNodeIds.Count == 0 && materials.Count == 0
            ? UnfamiliarEdit.DecorateLabel(
                modifies.Count == 1 ? $"Reshape: {labels.FirstOrDefault() ?? "object"}" : $"Reshape ({modifies.Count})",
                commandName,
                reshapeOrIdleObserved: true)
            : BuildBatchLabel(action, labels);
        // Journal-first: local ids until flush remaps (never wait on Core mint).
        var recordId = RecordBuilder.MintLocalRecordId();
        var payload = RecordBuilder.SpatialBatch(
            projectId,
            recordId,
            head,
            moves,
            creates,
            removedNodeIds,
            materials,
            recordLabel,
            session.Actor,
            timeline: target.Timeline,
            geometryModifies: modifies);

        var submit = OfflineRecordSubmit.TrySubmit(client, session, projectId, recordId, payload, recordLabel);
        head = submit.Queued
            ? submit.TimelineHead
            : PastEditFinalize.Apply(doc, session, client, target, submit.TimelineHead, recordLabel);

        foreach (var move in moves)
        {
            foreach (var id in session.TrackedObjectIds.ToList())
            {
                if (session.TryGetObject(id, out var st) && st.NodeId == move.NodeId)
                    session.UpdateMatrix(id, move.NewMatrix);
            }
        }

        // Register created objects with genesis + FirstSeen = this record so Land hides them
        // before this moment and places them from here forward.
        foreach (var id in createdGuids)
        {
            var obj = doc.Objects.FindId(id);
            if (obj is null || obj.IsDeleted || obj.Geometry is null) continue;
            var resolved = OfflineNodeResolve.Resolve(client, projectId, RecordBuilder.NativeRef(id));
            var nodeId = resolved.NodeId;
            ObjectRegistry.RegisterFromDocumentPose(session, obj, nodeId, recordId);
            MaterialCaptureService.SeedFingerprint(session, obj, nodeId);
            // Local pool seed only (CorePoolUpload is background). Always run when queued.
            SeedGeometryShape(doc, session, client, obj, nodeId);
        }

        // Revived objects (Undo of a delete/boolean): undo their death but KEEP their original birth
        // record, refresh their current pose, and re-anchor genesis to the restored geometry.
        foreach (var id in revivedGuids)
        {
            session.ClearRemovedRecord(id);
            var obj = doc.Objects.FindId(id);
            if (obj is null || obj.IsDeleted || obj.Geometry is null) continue;
            if (session.TryGetObject(id, out var revivedState) && !string.IsNullOrEmpty(revivedState.NodeId))
                session.UpdateMatrix(id, ObjectRegistry.ObservedLogicalMatrix(session, obj));
        }

        // Mark consumed objects as dead at this record (keep genesis so Land can restore them before it).
        foreach (var id in removedGuids)
            session.SetRemovedRecord(id, recordId);

        RegisterUntrackedDocumentObjects(doc, session, client, recordId);

        var parts = new List<string>(4);
        parts.Add($"{moves.Count} moved");
        if (creates.Count > 0) parts.Add($"{creates.Count} created");
        if (removedNodeIds.Count > 0) parts.Add($"{removedNodeIds.Count} removed");
        if (materials.Count > 0) parts.Add($"{materials.Count} appearance");
        if (modifies.Count > 0) parts.Add($"{modifies.Count} reshaped");
        // Quiet by default: chat spam + UI redraw make Extrude feel laggy. OOO_DEBUG=1 to see.
        OooLog.Debug($"OOO: recorded {string.Join(", ", parts)} in one moment - head {head}");

        // Observe (don't override): feed the learning layer so OOO improves its model of how each
        // command behaves over time. Capture correctness still comes from direct document diffing.
        var observedCommand = string.IsNullOrWhiteSpace(commandName) ? session.ActiveCommandName : commandName;

        if (!submit.Queued
            && session.MistLiveIsMutator
            && !string.IsNullOrEmpty(session.MistLiveSessionId))
        {
            var mistMsg = MistCollabService.AutoPublishAfterCapture(
                client, session, doc, moves, modifies, removedNodeIds, createdGuids, materials);
            if (!string.IsNullOrEmpty(mistMsg))
                OooLog.Line($"OOO Mist: {mistMsg}");
        }

        if (!submit.Queued)
        {
            EsiPlatformClient.EmitFireAndForget("record.submitted", new Dictionary<string, object>
            {
                ["command"] = observedCommand ?? commandName ?? "unknown",
                ["record_id"] = recordId,
            });

            var (orwdClasses, orwdChannels) = BuildOrwdChangeSummary(
                moves.Count, creates.Count, removedNodeIds.Count, materials.Count, modifies.Count);
            var affectedLayers = ScopeCapture.AffectedLayers(doc, CollectTouchedObjectIds(
                session, moves, createdGuids, modifies));
            EsiRecordSyncService.AfterRecord(
                doc,
                session,
                projectId,
                recordId,
                recordLabel,
                observedCommand ?? commandName,
                orwdClasses,
                orwdChannels,
                affectedLayers);
        }

        LearningJournal.RecordCapture(observedCommand, moves.Count, creates.Count, removedNodeIds.Count);
        if (modifies.Count > 0)
            LearningJournal.RecordReshape(observedCommand, modifies.Count);

        if (!submit.Queued)
            TimelineRepair.LearnFromUndo(doc, session, client, observedCommand, revivedGuids, createdGuids);

        // Capture-time seed from existing pool refs only (no Dup/serialize) so tip-lock Idle
        // cannot strand a raced-past moment. Idle may still polish layers when tip matches.
        SelfLearnService.SeedGroundTruthFromSession(doc, session, recordId);

        // Ground truth polish on Idle only (modeling zero-lag). Local create seeds cover crash window for new objs.
        var geometryRecoverable = SelfLearnService.HasRecoverableGeometry(projectId, recordId)
            || creates.Count > 0
            || modifies.Count > 0
            || moves.Count > 0;
        SessionJournal.TouchAfterRecord(
            projectId,
            head,
            SelfLearnService.ListRecordIds(projectId).Count,
            geometryRecoverable);

        // Journal-first: Idle tip-locked polish; History refreshes after debounced flush (not per Extrude).
        if (!submit.Queued)
            PostRecordWorkService.Schedule(doc, session, client, recordId, recordLabel);
        else
            PostRecordWorkService.ScheduleAfterQueuedCapture(doc, session, client, recordId);

        return true;
    }

    private static IEnumerable<Guid> CollectTouchedObjectIds(
        DocumentSession session,
        IReadOnlyList<RecordBuilder.SpatialMovePayload> moves,
        IReadOnlyList<Guid> createdGuids,
        IReadOnlyList<RecordBuilder.GeometryModifyPayload> modifies)
    {
        var ids = new HashSet<Guid>();
        foreach (var move in moves)
        {
            foreach (var id in session.TrackedObjectIds)
            {
                if (session.TryGetObject(id, out var st) && st.NodeId == move.NodeId)
                    ids.Add(id);
            }
        }
        foreach (var id in createdGuids)
            ids.Add(id);
        foreach (var mod in modifies)
        {
            foreach (var id in session.TrackedObjectIds)
            {
                if (session.TryGetObject(id, out var st) && st.NodeId == mod.NodeId)
                    ids.Add(id);
            }
        }
        return ids;
    }

    private static string BuildBatchLabel(string action, IReadOnlyList<string> labels)
    {
        if (labels.Count == 0) return action;
        if (labels.Count == 1) return $"{action}: {labels[0]}";

        var names = string.Join(", ", labels.Take(3));
        if (labels.Count > 3)
            names += $" (+{labels.Count - 3} more)";

        return $"{action} ({labels.Count} objects): {names}";
    }

    /// <summary>Compact ChangeClass + channel lists for ORWD chronicle / pattern learning.</summary>
    internal static (string[] Classes, string[] Channels) BuildOrwdChangeSummary(
        int moveCount,
        int createCount,
        int removeCount,
        int materialCount,
        int reshapeCount)
    {
        var classes = new List<string>(5);
        var channels = new HashSet<string>(StringComparer.Ordinal);
        if (moveCount > 0)
        {
            classes.Add("MOVED");
            channels.Add("spatial");
        }
        if (createCount > 0)
        {
            classes.Add("CREATED");
            channels.Add("geometry");
            channels.Add("spatial");
        }
        if (removeCount > 0)
        {
            classes.Add("REMOVED");
            channels.Add("geometry");
        }
        if (reshapeCount > 0)
        {
            classes.Add("REPLACED");
            channels.Add("geometry");
        }
        if (materialCount > 0)
        {
            classes.Add("MATERIAL_ONLY");
            channels.Add("material");
        }
        return (classes.ToArray(), channels.ToArray());
    }

    private static string DescribeCommand(string commandName) =>
        string.IsNullOrWhiteSpace(commandName) ? "Transform" : commandName;

    /// <summary>Native Rhino object-type tag stored on the created entity (informational).</summary>
    private static string KindFor(RhinoObject obj) => obj.ObjectType.ToString();

    /// <summary>Map Rhino geometry to an OOO GeometricClass (lowercase serde value).</summary>
    internal static string GeometricClassForObject(RhinoObject obj)
    {
        if (obj is InstanceObject) return "instance";

        return obj.Geometry switch
        {
            Brep brep => brep.IsSolid ? "solid" : "surface",
            Extrusion ext => ext.IsSolid ? "solid" : "surface",
            Mesh mesh => mesh.IsClosed ? "mesh-closed" : "mesh-open",
            SubD => "solid",
            Surface => "surface",
            Curve => "curve",
            global::Rhino.Geometry.Point => "point",
            PointCloud => "point",
            _ => "solid",
        };
    }

    internal static RecordBuilder.GeometryRefPayload? PersistGenesisGeometryForRepair(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string projectId,
        RhinoObject obj,
        double[] matrix) =>
        PersistGenesisGeometry(doc, session, client, projectId, obj, matrix);

    internal static byte[]? IdentityPoseBytesForRepair(
        DocumentSession session, RhinoObject obj, out GeometryBase? identityGeo) =>
        IdentityPoseBytes(session, obj, out identityGeo);

    /// <summary>
    /// Re-sync shape fingerprints after Land so the next command does not false-positive reshape.
    /// Must overwrite: Land rematerializes geometry and PrepareForAbsoluteLand cleared prior hashes;
    /// SeedGeometryShape alone is a no-op when a stale hash still exists.
    /// </summary>
    internal static void RefreshGeometryFingerprintAfterLand(
        RhinoDoc doc, DocumentSession session, OooHttpClient client, RhinoObject obj, string nodeId)
    {
        session.ClearGeomShape(nodeId);
        SeedGeometryShape(doc, session, client, obj, nodeId);
    }

    /// <summary>Map Rhino geometry to an OOO GeometricClass (lowercase serde value).</summary>
    private static string GeometricClassFor(RhinoObject obj) => GeometricClassForObject(obj);

    /// <summary>Register objects and genesis snapshots for absolute Land.</summary>
    public static System.Threading.Tasks.Task BaselineObjectsAsync(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string? genesisRecordId,
        string? syncedRecordId)
    {
        var projectId = session.ProjectId!;
        var identityRecordId = syncedRecordId ?? session.TimelineHead ?? genesisRecordId;
        var identityPull = TryLoadConfigurationAt(client, session, projectId, identityRecordId);
        var syncedMatrixByNode = identityPull is null
            ? null
            : ObjectRegistry.MatricesByNode(identityPull);
        var aliveNodes = syncedMatrixByNode is null
            ? new HashSet<string>(StringComparer.Ordinal)
            : new HashSet<string>(syncedMatrixByNode.Keys, StringComparer.Ordinal);
        var claimedNodes = new HashSet<string>(StringComparer.Ordinal);
        var stampCounts = new Dictionary<string, int>(StringComparer.Ordinal);
        Dictionary<string, GeometryBase>? legacyGeometryByNode = null;

        foreach (var candidate in doc.Objects.GetObjectList(ObjectType.AnyObject))
        {
            if (candidate.IsDeleted || candidate.Geometry is null || !IsDurableHistoryObject(candidate))
                continue;
            if (SealGeometryCache.IsCacheObject(candidate)) continue;
            var stamp = OooObjectIdentity.Read(candidate);
            if (string.IsNullOrEmpty(stamp)) continue;
            stampCounts[stamp!] = stampCounts.TryGetValue(stamp!, out var count) ? count + 1 : 1;
        }

        foreach (var obj in doc.Objects.GetObjectList(ObjectType.AnyObject))
        {
            if (obj.IsDeleted || obj.Geometry is null || !IsDurableHistoryObject(obj)) continue;
            if (SealGeometryCache.IsCacheObject(obj)) continue;

            var guid = obj.Id;
            var nativeRef = RecordBuilder.NativeRef(guid);
            var stamp = OooObjectIdentity.Read(obj);
            var stampIsUnique = !string.IsNullOrEmpty(stamp)
                                && stampCounts.TryGetValue(stamp!, out var count)
                                && count == 1;
            var existingNodeId = OooObjectIdentity.ChooseExistingNode(
                stamp,
                stampIsUnique,
                OfflineNodeResolve.LocalNodeId(nativeRef),
                aliveNodes,
                claimedNodes);
            if (existingNodeId is null && identityPull is not null && aliveNodes.Count > 0)
            {
                legacyGeometryByNode ??= LoadIdentityGeometryByNode(
                    client, projectId, identityPull);
                existingNodeId = MatchUniqueExistingNodeByGeometry(
                    obj, syncedMatrixByNode!, legacyGeometryByNode, claimedNodes);
            }
            var nodeId = existingNodeId
                         ?? client.ResolveNodeAsync(projectId, nativeRef).GetAwaiter().GetResult().NodeId;
            if (string.IsNullOrEmpty(nodeId)) continue;
            claimedNodes.Add(nodeId);

            if (syncedMatrixByNode is not null
                && syncedMatrixByNode.TryGetValue(nodeId, out var syncMatrix))
            {
                ObjectRegistry.RegisterFromSyncedMatrix(
                    session,
                    obj,
                    nodeId,
                    syncMatrix,
                    genesisRecordId);
            }
            else
            {
                ObjectRegistry.RegisterFromDocumentPose(session, obj, nodeId, genesisRecordId);
            }

            MaterialCaptureService.SeedFingerprint(session, obj, nodeId);
            SeedGeometryShape(doc, session, client, obj, nodeId);
        }

        return System.Threading.Tasks.Task.CompletedTask;
    }

    /// <summary>Re-anchor genesis to match saved .3dm geometry at a history record.</summary>
    public static void ResyncGenesisToRecord(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string atRecordId)
    {
        var projectId = session.ProjectId!;
        var pull = client
            .PullConfigurationAsync(projectId, atRecordId, "rhino", session.TimelineId)
            .GetAwaiter()
            .GetResult();
        var matrixByNode = ObjectRegistry.MatricesByNode(pull);

        RegisterUntrackedDocumentObjects(doc, session, client, atRecordId);

        foreach (var guid in session.TrackedObjectIds.ToList())
        {
            var obj = doc.Objects.FindId(guid);
            if (obj is null || obj.IsDeleted || obj.Geometry is null) continue;
            if (!session.TryGetObject(guid, out var state)) continue;
            if (!matrixByNode.TryGetValue(state.NodeId, out var matrix)) continue;

            ObjectRegistry.RegisterFromSyncedMatrix(session, obj, state.NodeId, matrix, null);
            session.UpdateMatrix(guid, matrix);
        }
    }

    private static void RegisterUntrackedDocumentObjects(
        RhinoDoc doc,
        DocumentSession session,
        OooHttpClient client,
        string firstSeenRecordId)
    {
        var projectId = session.ProjectId!;
        foreach (var obj in doc.Objects.GetObjectList(ObjectType.AnyObject))
        {
            if (obj.IsDeleted || obj.Geometry is null || !IsDurableHistoryObject(obj)) continue;
            if (session.IsTraceGhost(obj.Id)) continue;
            if (session.TryGetObject(obj.Id, out _)) continue;

            var resolved = client.ResolveNodeAsync(projectId, RecordBuilder.NativeRef(obj.Id))
                .GetAwaiter()
                .GetResult();
            ObjectRegistry.RegisterFromDocumentPose(session, obj, resolved.NodeId, firstSeenRecordId);
            MaterialCaptureService.SeedFingerprint(session, obj, resolved.NodeId);
            SeedGeometryShape(doc, session, client, obj, resolved.NodeId);
        }
    }

    private static Dictionary<string, double[]>? TryLoadMatricesAt(
        OooHttpClient client,
        DocumentSession session,
        string projectId,
        string? atRecordId)
    {
        var pull = TryLoadConfigurationAt(client, session, projectId, atRecordId);
        if (pull is null) return null;

        var map = ObjectRegistry.MatricesByNode(pull);
        return map.Count > 0 ? map : null;
    }

    private static PullConfigurationResponse? TryLoadConfigurationAt(
        OooHttpClient client,
        DocumentSession session,
        string projectId,
        string? atRecordId)
    {
        if (string.IsNullOrEmpty(atRecordId)) return null;

        try
        {
            return client.PullConfigurationAsync(
                    projectId,
                    atRecordId,
                    "rhino",
                    session.TimelineId)
                .GetAwaiter()
                .GetResult();
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Pre-stamp migration only: load identity-pose shapes for alive nodes at the saved record.
    /// Exact stamps remain authoritative; geometry is used only when one historical node is an
    /// unambiguous pure-shape match for an unstamped object.
    /// </summary>
    private static Dictionary<string, GeometryBase> LoadIdentityGeometryByNode(
        OooHttpClient client,
        string projectId,
        PullConfigurationResponse pull)
    {
        var result = new Dictionary<string, GeometryBase>(StringComparer.Ordinal);
        foreach (var entity in pull.Configuration.Entities)
        {
            if (entity.Removed || string.IsNullOrEmpty(entity.NodeId)) continue;
            var hash = entity.GeometryContentHash;
            if (string.IsNullOrWhiteSpace(hash)) continue;

            try
            {
                byte[] bytes;
                if (LocalGeometryPool.TryGet(projectId, hash!, out var local) && local.Length > 0)
                    bytes = local;
                else
                    bytes = client.PoolGetAsync(projectId, hash!).GetAwaiter().GetResult();

                if (bytes.Length == 0) continue;
                if (RhinoGeometryBlob.TryDeserialize(bytes, out var geometry, out _)
                    && geometry is not null)
                    result[entity.NodeId] = geometry;
            }
            catch
            {
                // Missing legacy pool data is not permission to guess an identity.
            }
        }

        return result;
    }

    private static string? MatchUniqueExistingNodeByGeometry(
        RhinoObject obj,
        IReadOnlyDictionary<string, double[]> matrixByNode,
        IReadOnlyDictionary<string, GeometryBase> identityGeometryByNode,
        ISet<string> claimedNodes)
    {
        if (obj.Geometry is null) return null;

        string? match = null;
        foreach (var kvp in identityGeometryByNode)
        {
            var nodeId = kvp.Key;
            if (claimedNodes.Contains(nodeId)) continue;
            if (!matrixByNode.TryGetValue(nodeId, out var matrix) || matrix.Length != 16) continue;

            var observed = obj.Geometry.Duplicate();
            if (!RhinoTransformUtil.FromMatrix(matrix).TryGetInverse(out var inverse)) continue;
            observed.Transform(inverse);

            if (!GeometryBase.GeometryEquals(observed, kvp.Value)) continue;
            if (match is not null) return null; // ambiguous: never guess between identical nodes
            match = nodeId;
        }

        return match;
    }
}
