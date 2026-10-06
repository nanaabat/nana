using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using Ooo.Client;
using Rhino.Geometry;

namespace Ooo.Rhino;

/// <summary>Per-Rhino-document OOO state (project, timeline head, object transforms).</summary>
public sealed class DocumentSession
{
    private static readonly ConcurrentDictionary<uint, DocumentSession> ByDoc = new();

    public string? ProjectId { get; set; }
    /// <summary>Esi projects.id — for chronicle viewport uploads.</summary>
    public string? EsiProjectId { get; set; }
    /// <summary>Esi project URL — written into per-file vault anchor on save.</summary>
    public string? EsiProjectUrl { get; set; }
    /// <summary>
    /// Vault display title after Rename (or vault.json label). When set, Save must not
    /// overwrite Esi title with the CAD filename stem.
    /// </summary>
    public string? VaultDisplayTitle { get; set; }
    public string? ConnectedDocumentPath { get; set; }
    /// <summary>
    /// Active sheet identity under this vault (filename or <c>unsaved:{docUid}</c>).
    /// History Seals/Moments are filtered to this sheet (ADR-016 / Law 5).
    /// </summary>
    public string? EchoSheetId { get; set; }
    /// <summary>Full host path for the active sheet when saved.</summary>
    public string? EchoSheetPath { get; set; }
    /// <summary>
    /// True after Connect NewSheet (this canvas bound as a new sheet). Legacy vault
    /// Seals without sheet_id must not appear until this sheet captures its own.
    /// </summary>
    public bool IsNewSheetBind { get; set; }
    /// <summary>
    /// Exclusive lower bound for NewSheet History Moments: vault tip at bind time.
    /// Moments at or before this record belong to a former sheet.
    /// </summary>
    public string? SheetHistoryExclusiveAfter { get; set; }
    public string TimelineId { get; set; } = "tl_main";
    public string? TimelineHead { get; set; }
    public string? GenesisRecordId { get; set; }
    public string? SyncedRecordId { get; set; }
    /// <summary>File fingerprint (size + mtime) of last tip .3dm upload attempt.</summary>
    public string? LastUploadedTipCadHash { get; set; }
    /// <summary>Content sha256 of last tip .3dm stored in Esi CAS (Chronicle Download dedupe).</summary>
    public string? LastUploadedTipCadSha256 { get; set; }
    /// <summary>Core record_id last linked for Chronicle tip CAD Download.</summary>
    public string? LastUploadedTipCadRecordId { get; set; }
    public string Actor { get; set; } = Environment.UserName;
    /// <summary>owner / maintainer / contributor / viewer from Esi link. Empty means solo owner.</summary>
    public string? MembershipRole { get; set; }
    /// <summary>Active Mist canvas session id (eng: live session).</summary>
    public string? MistLiveSessionId { get; set; }
    public string? MistLiveDocumentId { get; set; }
    public long MistLiveLastSeq { get; set; }
    public bool MistLiveIsMutator { get; set; }
    /// <summary>Shell document for composition (ADR-015). Default primary.</summary>
    public string MistShellDocumentId { get; set; } = "primary";
    /// <summary>Document currently being edited on canvas (shell or linked part id).</summary>
    public string MistActiveDocumentId { get; set; } = "primary";
    /// <summary>Linked part document ids composed into the shell.</summary>
    public List<MistCompositionLink> MistLinks { get; } = new();
    /// <summary>Last main tip seen via vault tip signal (soft refresh).</summary>
    public string? MistLastMainTipHead { get; set; }
    public string? ViewingRecordId { get; set; }
    public string? LandedRecordId { get; set; }
    /// <summary>Human label of the record last landed on — shown in branch prompts and History panel.</summary>
    public string? LandedRecordLabel { get; set; }

    /// <summary>
    /// The record the real (Working) geometry physically is. Written only by Land, by a recorded
    /// capture (new tip), and by history moves that keep the canvas (Connect, ReturnToLatest, fork,
    /// merge). Null means "same as <see cref="TimelineHead"/>" (fresh Connect). Never infer Working
    /// from TimelineHead alone: after a past Land the tip is not on the canvas.
    /// </summary>
    public string? WorkingRecordId { get; set; }

    internal const string CanvasTruthRule =
        "WorkingRecordId is the only answer to 'which moment is the real geometry'. "
        + "TimelineHead is the tip of history, not the canvas. Tip Seal click after a past Land "
        + "must rebuild the tip, never just un-hide Working. Clear/Back/Seal keep LandedRecordId "
        + "when Working is a past record so past-edit detection survives.";

    /// <summary>Record the Working geometry represents (tip when unknown).</summary>
    public string? WorkingRecordIdOrHead => WorkingRecordId ?? TimelineHead;

    /// <summary>True when the real geometry on the canvas is <paramref name="recordId"/>.</summary>
    public bool WorkingIs(string? recordId)
    {
        if (string.IsNullOrEmpty(recordId)) return false;
        var working = WorkingRecordIdOrHead;
        if (string.IsNullOrEmpty(working)) return false;
        if (string.Equals(working, recordId, StringComparison.Ordinal)) return true;
        if (string.IsNullOrEmpty(ProjectId)) return false;
        return string.Equals(
            IdRemapStore.ResolveRecord(ProjectId!, working!),
            IdRemapStore.ResolveRecord(ProjectId!, recordId!),
            StringComparison.Ordinal);
    }

    /// <summary>True when Working is the tip of the active timeline.</summary>
    public bool WorkingIsTip => !string.IsNullOrEmpty(TimelineHead) && WorkingIs(TimelineHead);

    /// <summary>
    /// Single owner for canvas flags when the Working geometry IS <paramref name="recordId"/>
    /// (after Land, after a recorded capture, after Clear with no stage up).
    /// </summary>
    public void SetCanvasWorking(string? recordId, string? label = null)
    {
        if (string.IsNullOrEmpty(recordId)) recordId = TimelineHead;
        WorkingRecordId = recordId;
        ViewingRecordId = recordId;
        HistoryPreviewActive = false;
        if (!string.IsNullOrEmpty(label)) LandedRecordLabel = label;
        if (WorkingIsTip || string.IsNullOrEmpty(recordId))
        {
            LandedRecordId = null;
            LandedRecordLabel = null;
            ClearPastEditBase();
        }
        else
        {
            LandedRecordId = recordId;
            SetPastEditBase(recordId!, LandedRecordLabel);
        }
    }

    /// <summary>
    /// Single owner for canvas flags while an Echo stage (hidden Working + visible cache set) shows
    /// <paramref name="recordId"/>. Working geometry is untouched; <see cref="WorkingRecordId"/> stays.
    /// </summary>
    public void SetCanvasEchoStage(string recordId, string? label = null)
    {
        if (string.IsNullOrEmpty(recordId)) return;
        ViewingRecordId = recordId;
        HistoryPreviewActive = true;
        if (!string.IsNullOrEmpty(label)) LandedRecordLabel = label;
        LandedRecordId = recordId;
        SetPastEditBase(recordId, LandedRecordLabel);
    }

    /// <summary>
    /// Leave the Echo stage without touching geometry: flags go back to what Working really is.
    /// If Working is a past record (committed Land), LandedRecordId stays set so edits are still
    /// detected as past edits and the tip Seal is still rebuilt on click.
    /// </summary>
    public void ExitEchoStageFlags()
    {
        var working = WorkingRecordIdOrHead;
        WorkingRecordId = working;
        ViewingRecordId = working;
        HistoryPreviewActive = false;
        PendingPastEditMode = null;
        if (WorkingIsTip || string.IsNullOrEmpty(working))
        {
            LandedRecordId = null;
            LandedRecordLabel = null;
            ClearPastEditBase();
        }
        else
        {
            LandedRecordId = working;
            SetPastEditBase(working!, LandedRecordLabel);
        }
    }

    /// <summary>Journal flush replaced a local record id: keep canvas truth pointing at the same moment.</summary>
    public void RemapCanvasRecord(string localId, string serverId)
    {
        if (string.IsNullOrEmpty(localId) || string.IsNullOrEmpty(serverId)) return;
        if (string.Equals(WorkingRecordId, localId, StringComparison.Ordinal))
            WorkingRecordId = serverId;
        if (string.Equals(ViewingRecordId, localId, StringComparison.Ordinal))
            ViewingRecordId = serverId;
        if (string.Equals(LandedRecordId, localId, StringComparison.Ordinal))
            LandedRecordId = serverId;
        if (string.Equals(PastEditBaseRecordId, localId, StringComparison.Ordinal))
            PastEditBaseRecordId = serverId;
    }

    /// <summary>Pure policy test (no Rhino doc): canvas truth survives tip clicks after a past Land.</summary>
    internal static bool SelfTestCanvasTruth(out string detail)
    {
        var s = new DocumentSession { TimelineHead = "rec_tip" };
        if (!s.WorkingIsTip) { detail = "fresh session must read Working as tip"; return false; }

        // Committed Land at a past record.
        s.SetCanvasWorking("rec_past", "plus · Move");
        if (s.WorkingIs("rec_tip")) { detail = "after past Land, Working must not be tip"; return false; }
        if (!string.Equals(s.LandedRecordId, "rec_past", StringComparison.Ordinal))
        { detail = "past Land must keep LandedRecordId"; return false; }
        if (s.HistoryPreviewActive) { detail = "committed Land is not a preview"; return false; }

        // Tip Seal clicked: the old code treated this as 'restore Working'. It must not.
        if (s.WorkingIs("rec_tip")) { detail = "tip must need a rebuild"; return false; }

        // Echo stage over the past Working, then Clear: truth must still say past.
        s.SetCanvasEchoStage("rec_other");
        if (!s.HistoryPreviewActive || !string.Equals(s.ViewingRecordId, "rec_other", StringComparison.Ordinal))
        { detail = "stage must set viewing"; return false; }
        s.ExitEchoStageFlags();
        if (!string.Equals(s.LandedRecordId, "rec_past", StringComparison.Ordinal)
            || !string.Equals(s.ViewingRecordId, "rec_past", StringComparison.Ordinal))
        { detail = "Clear must not claim tip while Working is past"; return false; }

        // Land back at tip clears past state.
        s.SetCanvasWorking("rec_tip");
        if (s.LandedRecordId is not null || !s.WorkingIsTip)
        { detail = "Land at tip must clear LandedRecordId"; return false; }

        // Recorded capture: new tip is Working.
        s.TimelineHead = "rec_new";
        s.SetCanvasWorking("rec_new");
        if (!s.WorkingIsTip || s.LandedRecordId is not null)
        { detail = "recorded capture must make new tip Working"; return false; }

        // Journal remap keeps truth.
        s.SetCanvasWorking("rec_local_1");
        s.TimelineHead = "rec_local_1";
        s.RemapCanvasRecord("rec_local_1", "rec_server_1");
        s.TimelineHead = "rec_server_1";
        if (!s.WorkingIsTip) { detail = "remap must follow server id"; return false; }

        detail = CanvasTruthRule;
        return true;
    }

    /// <summary>
    /// Sticky past-edit base: survives accidental LandedRecordId clears so StayOnMain /
    /// BranchMerge / BranchExplore keep working until the edit is recorded or the user
    /// returns to tip.
    /// </summary>
    public string? PastEditBaseRecordId { get; set; }
    public string? PastEditBaseLabel { get; set; }

    public void SetPastEditBase(string recordId, string? label)
    {
        if (string.IsNullOrWhiteSpace(recordId)) return;
        PastEditBaseRecordId = recordId;
        PastEditBaseLabel = label;
    }

    public void ClearPastEditBase()
    {
        PastEditBaseRecordId = null;
        PastEditBaseLabel = null;
        PendingPastEditMode = null;
    }

    /// <summary>
    /// Explicit Time Machine choice from StayOnMain / BranchMerge / BranchExplore commands.
    /// Null = no auto popup; past edits append to Working tip.
    /// </summary>
    public BranchService.PastEditMode? PendingPastEditMode { get; set; }
    /// <summary>Short status line for History panel / offline guards (not persisted).</summary>
    public string? StatusHint { get; set; }

    /// <summary>
    /// Echo Compare: Looking vs Working.
    /// Same sheet: any History version or Seal vs Working tip (one viewport + labels).
    /// Knifed child: Looking may be parent tip; second Rhino window is the other viewport.
    /// </summary>
    public bool CompareActive { get; set; }
    /// <summary>Working tip record when Compare started (return target).</summary>
    public string? CompareWorkingRecordId { get; set; }
    public string? CompareWorkingLabel { get; set; }
    /// <summary>Current Looking record while Compare is on.</summary>
    public string? CompareLookingRecordId { get; set; }
    public string? CompareLookingLabel { get; set; }

    /// <summary>Soft link: parent sheet path when this doc is a knifed child (until Zip).</summary>
    public string? KnifeFromHostPath { get; set; }
    /// <summary>Parent tip / cut record id when knifed.</summary>
    public string? KnifeFromRecordId { get; set; }

    /// <summary>True when this sheet was opened as a Knife child (soft link until Zip).</summary>
    public bool IsKnifedChild =>
        !string.IsNullOrWhiteSpace(KnifeFromHostPath)
        || (!string.IsNullOrEmpty(TimelineId)
            && TimelineId.StartsWith("tl_knife_", StringComparison.Ordinal));

    /// <summary>Clear soft link after Zip / marriage.</summary>
    public void ClearKnifeSoftLink()
    {
        KnifeFromHostPath = null;
        KnifeFromRecordId = null;
    }

    /// <summary>Trace pad active for this document (ADR-017).</summary>
    public bool TraceActive { get; set; }
    public string? TraceWorkingSheetId { get; set; }
    public int TraceFocusIndex { get; set; }
    public int TracePageCount { get; set; }

    /// <summary>Last pad snapshot from Core (panel chrome + Compare multi-look).</summary>
    public TraceStackDto? TraceLastStack { get; set; }

    /// <summary>Dim Trace page ghosts (untracked, pool-realized). Not captured.</summary>
    public List<TraceGhostEntry> TraceGhosts { get; } = new();

    public bool IsTraceGhost(Guid id)
    {
        for (var i = 0; i < TraceGhosts.Count; i++)
        {
            if (TraceGhosts[i].ObjectId == id) return true;
        }
        return false;
    }

    public void ClearTraceGhosts()
    {
        TraceGhosts.Clear();
    }

    /// <summary>True while Esi auth or Core is unavailable; geometry stays, capture pauses.</summary>
    public bool AccessPaused { get; set; }

    /// <summary>Human reason shown in History when <see cref="AccessPaused"/>.</summary>
    public string? AccessPausedReason { get; set; }

    public bool SuppressCapture { get; set; }
    /// <summary>Nested Rhino commands (e.g. Trim picking) — defer idle appearance reconcile.</summary>
    public int CommandCaptureDepth { get; set; }
    /// <summary>Next Rhino Undo reverts an OOO Land preview — do not record it as user edits.</summary>
    public bool ExpectLandUndoRevert { get; set; }
    /// <summary>User previewed an earlier record — skip Rhino Undo/Redo capture until the next real edit.</summary>
    public bool HistoryPreviewActive { get; set; }
    /// <summary>Objects skipped on last Land (pool miss). Second History click may retry.</summary>
    public int LastLandSkipped { get; set; }
    /// <summary>Guard against self-correct → land → verify loops.</summary>
    public bool SelfCorrectInProgress { get; set; }
    public Transform? PendingTransform { get; set; }
    public (Guid Id, string Label)[]? PendingTransformItems { get; set; }
    public Dictionary<Guid, double[]>? PendingPreTransformMatrices { get; set; }
    public string? ActiveCommandName { get; set; }

    /// <summary>Document object GUIDs snapshotted at command start — diffed on end to find created objects.</summary>
    public HashSet<Guid>? PreCommandObjectIds { get; set; }

    /// <summary>Appearance (color/material) per object snapshotted at command start — diffed on end (1C).</summary>
    public Dictionary<Guid, Dictionary<string, string>>? PreCommandAppearance { get; set; }

    public HashSet<Guid> LandHiddenObjectIds { get; } = new();

    private readonly Dictionary<string, SelfLearnService.RecordSnapshot> _groundTruthByRecord =
        new(StringComparer.Ordinal);

    internal void SetGroundTruth(string recordId, SelfLearnService.RecordSnapshot snap) =>
        _groundTruthByRecord[recordId] = snap;

    internal bool TryGetGroundTruth(string recordId, out SelfLearnService.RecordSnapshot snap) =>
        _groundTruthByRecord.TryGetValue(recordId, out snap!);

    /// <summary>Alias this session's ground truth from a local record id to its server id (journal flush).</summary>
    internal void RemapGroundTruth(string localId, string serverId)
    {
        if (string.IsNullOrEmpty(localId)
            || string.IsNullOrEmpty(serverId)
            || string.Equals(localId, serverId, StringComparison.Ordinal))
            return;
        if (_groundTruthByRecord.TryGetValue(localId, out var snap))
            _groundTruthByRecord[serverId] = snap;
    }

    /// <summary>Any open document currently bound to an OOO project.</summary>
    public static bool AnyConnected()
    {
        foreach (var s in ByDoc.Values)
        {
            if (!string.IsNullOrEmpty(s.ProjectId)) return true;
        }
        return false;
    }

    /// <summary>Connected sessions (bound ProjectId), for Core vault reachability checks.</summary>
    public static IEnumerable<DocumentSession> ConnectedSessions()
    {
        foreach (var s in ByDoc.Values)
        {
            if (!string.IsNullOrEmpty(s.ProjectId))
                yield return s;
        }
    }

    /// <summary>First open document serial bound to this vault id (Chronicle Idle capture).</summary>
    public static bool TrySerialForProject(string projectId, out uint serial)
    {
        serial = 0;
        if (string.IsNullOrWhiteSpace(projectId)) return false;
        foreach (var kv in ByDoc)
        {
            if (!string.Equals(kv.Value.ProjectId, projectId, StringComparison.Ordinal))
                continue;
            serial = kv.Key;
            return true;
        }

        return false;
    }

    /// <summary>Unbind every document session (subscription revoked / sign-in expired).</summary>
    public static void DisconnectAll()
    {
        foreach (var s in ByDoc.Values)
        {
            s.ProjectId = null;
            s.EsiProjectId = null;
            s.EsiProjectUrl = null;
            s.ConnectedDocumentPath = null;
            s.EchoSheetId = null;
            s.EchoSheetPath = null;
            s.IsNewSheetBind = false;
            s.SheetHistoryExclusiveAfter = null;
            s.TimelineHead = null;
            s.AccessPaused = false;
            s.AccessPausedReason = null;
        }
    }

    /// <summary>
    /// Soft-pause OOO (auth or Core down) without wiping vault identity or geometry.
    /// History stays bound so Connect (dc) can resume the same project.
    /// </summary>
    public static void PauseAllAccess(string reason)
    {
        foreach (var s in ByDoc.Values)
        {
            if (string.IsNullOrEmpty(s.ProjectId)) continue;
            s.AccessPaused = true;
            s.AccessPausedReason = reason;
        }
    }

    public static void ClearAccessPause()
    {
        foreach (var s in ByDoc.Values)
        {
            s.AccessPaused = false;
            s.AccessPausedReason = null;
        }
    }

    public void ClearPendingCapture()
    {
        PendingTransform = null;
        PendingTransformItems = null;
        PendingPreTransformMatrices = null;
        PreCommandObjectIds = null;
        PreCommandAppearance = null;
    }

    private readonly Dictionary<Guid, ObjectState> _objects = new();
    private readonly Dictionary<Guid, GenesisSnapshot> _genesis = new();
    private readonly Dictionary<Guid, string> _firstSeenRecord = new();
    private readonly Dictionary<Guid, string> _removedRecord = new();
    private readonly Dictionary<string, Guid> _nodeToGuid = new(StringComparer.Ordinal);

    // Genesis geometry (identity pose) cached by content hash, so deterministic Land can rebuild any
    // node's exact geometry without re-downloading the same pool blob on every record click.
    private readonly Dictionary<string, GeometryBase> _genesisByHash = new(StringComparer.Ordinal);

    // 1C/1C+ appearance: last observed state per node so the reconcile only emits when something actually
    // changed (no flooding) and Land can refresh it after restoring to avoid a capture feedback loop.
    //  - _appearanceByNode : object attribute appearance (color, color_source, material_*source, layer)
    //  - _materialHashByNode/_materialJsonByNode : render-material fingerprint + last recorded blob json
    //  - _layerFpById/_layerJsonById : per-layer state (color + render material) keyed by stable layer GUID
    private readonly Dictionary<string, Dictionary<string, string>> _appearanceByNode =
        new(StringComparer.Ordinal);
    /// <summary>Appearance at first connect/registration — Land falls back here for properties not yet in the timeline.</summary>
    private readonly Dictionary<string, Dictionary<string, string>> _appearanceBaselineByNode =
        new(StringComparer.Ordinal);
    private readonly Dictionary<string, ulong> _materialHashByNode = new(StringComparer.Ordinal);
    private readonly Dictionary<string, string> _materialJsonByNode = new(StringComparer.Ordinal);
    private readonly Dictionary<Guid, string> _layerFpById = new();
    private readonly Dictionary<Guid, string> _layerJsonById = new();

    /// <summary>While true, appearance reconcile is paused (e.g. during Land) to avoid feedback loops.</summary>
    public bool MaterialCaptureSuspended { get; set; }

    public Dictionary<string, string>? GetAppearanceSnapshot(string nodeId) =>
        _appearanceByNode.TryGetValue(nodeId, out var snap) ? snap : null;

    public void SetAppearanceSnapshot(string nodeId, Dictionary<string, string> snapshot)
    {
        if (!string.IsNullOrEmpty(nodeId)) _appearanceByNode[nodeId] = snapshot;
    }

    public Dictionary<string, string>? GetAppearanceBaseline(string nodeId) =>
        _appearanceBaselineByNode.TryGetValue(nodeId, out var snap) ? snap : null;

    public void SetAppearanceBaseline(string nodeId, Dictionary<string, string> snapshot)
    {
        if (!string.IsNullOrEmpty(nodeId) && !_appearanceBaselineByNode.ContainsKey(nodeId))
            _appearanceBaselineByNode[nodeId] = snapshot;
    }

    public void EnsureAppearanceBaseline(string nodeId, Dictionary<string, string> snapshot)
    {
        if (!string.IsNullOrEmpty(nodeId))
            _appearanceBaselineByNode[nodeId] = snapshot;
    }

    public void ClearAppearanceBaselines() => _appearanceBaselineByNode.Clear();

    public bool TryGetMaterialFingerprint(string nodeId, out ulong hash) =>
        _materialHashByNode.TryGetValue(nodeId, out hash);

    public void SetMaterialFingerprint(string nodeId, ulong hash)
    {
        if (!string.IsNullOrEmpty(nodeId)) _materialHashByNode[nodeId] = hash;
    }

    public string? GetMaterialJson(string nodeId) =>
        _materialJsonByNode.TryGetValue(nodeId, out var json) ? json : null;

    public void SetMaterialJson(string nodeId, string json)
    {
        if (!string.IsNullOrEmpty(nodeId)) _materialJsonByNode[nodeId] = json;
    }

    // Geometry-shape memory (1D / drift recovery): the content hash of each node's identity-pose geometry
    // and the last geometry ref recorded for it. Lets the reconciler tell a reshape apart from a move and
    // emit geometry.modified only when the SHAPE actually changed. ReshapeWatch holds objects Rhino told us
    // were replaced (any cause — command, panel, drag, an op we don't recognize) pending the next reconcile.
    private readonly Dictionary<string, string> _geomShapeByNode = new(StringComparer.Ordinal);
    private readonly Dictionary<string, RecordBuilder.GeometryRefPayload> _lastGeomRefByNode =
        new(StringComparer.Ordinal);

    /// <summary>Objects whose geometry was replaced since the last reconcile (drift candidates).</summary>
    public HashSet<Guid> ReshapeWatch { get; } = new();

    public bool TryGetGeomShape(string nodeId, out string hash) =>
        _geomShapeByNode.TryGetValue(nodeId, out hash!);

    public void SetGeomShape(string nodeId, string hash)
    {
        if (!string.IsNullOrEmpty(nodeId)) _geomShapeByNode[nodeId] = hash;
    }

    public RecordBuilder.GeometryRefPayload? GetLastGeomRef(string nodeId) =>
        _lastGeomRefByNode.TryGetValue(nodeId, out var r) ? r : null;

    public void SetLastGeomRef(string nodeId, RecordBuilder.GeometryRefPayload geomRef)
    {
        if (!string.IsNullOrEmpty(nodeId)) _lastGeomRefByNode[nodeId] = geomRef;
    }

    public bool TryGetLayerFingerprint(Guid layerId, out string fingerprint) =>
        _layerFpById.TryGetValue(layerId, out fingerprint!);

    public void SetLayerFingerprint(Guid layerId, string fingerprint) => _layerFpById[layerId] = fingerprint;

    public string? GetLayerJson(Guid layerId) =>
        _layerJsonById.TryGetValue(layerId, out var json) ? json : null;

    public void SetLayerJson(Guid layerId, string json) => _layerJsonById[layerId] = json;

    /// <summary>All OOO node ids currently mapped to a Rhino object this session.</summary>
    public List<string> MappedNodeIds() => new(_nodeToGuid.Keys);

    public bool TryGetGenesisByHash(string contentHash, out GeometryBase geometry) =>
        _genesisByHash.TryGetValue(contentHash, out geometry!);

    public void CacheGenesisByHash(string contentHash, GeometryBase geometry)
    {
        if (!string.IsNullOrEmpty(contentHash) && geometry is not null)
            _genesisByHash[contentHash] = geometry.Duplicate();
    }

    public static DocumentSession ForDocument(uint serialNumber) =>
        ByDoc.GetOrAdd(serialNumber, _ => new DocumentSession());

    public static void RemoveDocument(uint serialNumber) => ByDoc.TryRemove(serialNumber, out _);

    public IEnumerable<Guid> TrackedObjectIds => _objects.Keys;

    public bool TryGetObject(Guid id, out ObjectState state) => _objects.TryGetValue(id, out state!);

    public bool HasGenesisSnapshot(Guid id) => _genesis.ContainsKey(id);

    public bool TryGetGenesisSnapshot(Guid id, out GenesisSnapshot snapshot) =>
        _genesis.TryGetValue(id, out snapshot!);

    public bool TryGetFirstSeenRecord(Guid id, out string recordId) =>
        _firstSeenRecord.TryGetValue(id, out recordId!);

    /// <summary>Current Rhino object GUID for an OOO node (tracks rebuilds across Land).</summary>
    public bool TryGetGuidForNode(string nodeId, out Guid guid) =>
        _nodeToGuid.TryGetValue(nodeId, out guid);

    /// <summary>
    /// Rhino re-creates a deleted object under a new GUID. Move all OOO state (node id, genesis,
    /// first-seen, node→guid map) from the old GUID to the new one so identity and history survive.
    /// </summary>
    public void RemapGuid(Guid oldGuid, Guid newGuid, double[] newMatrix)
    {
        if (oldGuid == newGuid) return;
        if (!_objects.TryGetValue(oldGuid, out var state)) return;

        _objects[newGuid] = new ObjectState(state.NodeId, (double[])newMatrix.Clone());
        _objects.Remove(oldGuid);
        _nodeToGuid[state.NodeId] = newGuid;

        if (_genesis.TryGetValue(oldGuid, out var genesis))
        {
            _genesis[newGuid] = genesis;
            _genesis.Remove(oldGuid);
        }

        if (_firstSeenRecord.TryGetValue(oldGuid, out var firstSeen))
        {
            _firstSeenRecord[newGuid] = firstSeen;
            _firstSeenRecord.Remove(oldGuid);
        }

        if (_removedRecord.TryGetValue(oldGuid, out var removed))
        {
            _removedRecord[newGuid] = removed;
            _removedRecord.Remove(oldGuid);
        }

        LandHiddenObjectIds.Remove(oldGuid);
    }

    public void SetFirstSeenRecord(Guid id, string recordId) =>
        _firstSeenRecord[id] = recordId;

    /// <summary>The record at which this object was consumed/deleted (Boolean, Trim, Split, Delete).</summary>
    public bool TryGetRemovedRecord(Guid id, out string recordId) =>
        _removedRecord.TryGetValue(id, out recordId!);

    public void SetRemovedRecord(Guid id, string recordId) =>
        _removedRecord[id] = recordId;

    /// <summary>An object that was consumed/deleted has reappeared (e.g. Rhino Undo) — it lives again.</summary>
    public void ClearRemovedRecord(Guid id) => _removedRecord.Remove(id);

    public bool HasRemovedRecord(Guid id) => _removedRecord.ContainsKey(id);

    /// <summary>Drop guid↔node maps so the next Land rebuilds the document from Core only.</summary>
    public void PrepareForAbsoluteLand()
    {
        _objects.Clear();
        _nodeToGuid.Clear();
        LandHiddenObjectIds.Clear();
        // Rematerialized geometry can serialize differently than the pre-Land pool hash.
        // Dropping shape fingerprints forces RefreshGeometryFingerprintAfterLand to re-seed,
        // otherwise the next Move after BranchExplore false-fires geometry.modified and
        // Core land rebuilds the wrong shapes (fork moment ≠ explore child).
        _geomShapeByNode.Clear();
        _lastGeomRefByNode.Clear();
        ReshapeWatch.Clear();
    }

    /// <summary>Copy of node → shape hash memory (taken before Echo scrub borrows it).</summary>
    public Dictionary<string, string> SnapshotGeomShapes() =>
        new(_geomShapeByNode, StringComparer.Ordinal);

    /// <summary>
    /// Put Working shape memory back after Echo stage. Only nodes present in the snapshot are
    /// restored; nodes first seen while scrubbing keep whatever the stage recorded.
    /// </summary>
    public void RestoreGeomShapes(IReadOnlyDictionary<string, string> snapshot)
    {
        if (snapshot is null) return;
        foreach (var kvp in snapshot)
        {
            if (string.IsNullOrEmpty(kvp.Key) || string.IsNullOrEmpty(kvp.Value)) continue;
            _geomShapeByNode[kvp.Key] = kvp.Value;
        }
    }

    /// <summary>Clear one node's shape memory so the next seed overwrites (post-Land refresh).</summary>
    public void ClearGeomShape(string nodeId)
    {
        if (string.IsNullOrEmpty(nodeId)) return;
        _geomShapeByNode.Remove(nodeId);
        _lastGeomRefByNode.Remove(nodeId);
    }

    /// <summary>Align consumed/revived markers with Core replay at this record.</summary>
    public void SyncLifecycleFromConfiguration(
        string atRecordId,
        IEnumerable<SpatialEntityDto> entities)
    {
        var alive = new HashSet<string>(StringComparer.Ordinal);
        foreach (var entity in entities)
        {
            if (!entity.Removed && !string.IsNullOrEmpty(entity.NodeId))
                alive.Add(entity.NodeId);
        }

        foreach (var node in MappedNodeIds())
        {
            if (!TryGetGuidForNode(node, out var guid)) continue;
            if (alive.Contains(node))
                ClearRemovedRecord(guid);
            else
                SetRemovedRecord(guid, atRecordId);
        }
    }

    private readonly Dictionary<string, GenesisSnapshot> _genesisBackupByNode =
        new(StringComparer.Ordinal);

    /// <summary>Snapshot node→genesis before absolute Land clears guid maps (genesis-row fallback).</summary>
    public void BackupGenesisByNode()
    {
        _genesisBackupByNode.Clear();
        foreach (var node in MappedNodeIds())
        {
            if (TryGetGuidForNode(node, out var guid) && TryGetGenesisSnapshot(guid, out var snap))
                _genesisBackupByNode[node] = snap;
        }
    }

    public bool TryGetGenesisBackupForNode(string nodeId, out GenesisSnapshot snapshot) =>
        _genesisBackupByNode.TryGetValue(nodeId, out snapshot!);

    public void EnsureGenesisSnapshot(Guid id, GeometryBase geometry, double[] matrix)
    {
        if (_genesis.ContainsKey(id)) return;
        _genesis[id] = new GenesisSnapshot(geometry, matrix);
    }

    public void SetGenesisSnapshot(Guid id, GeometryBase geometry, double[] matrix) =>
        _genesis[id] = new GenesisSnapshot(geometry, matrix);

    public void SetObject(Guid id, string nodeId, double[] matrix, string? firstSeenRecordId = null)
    {
        _objects[id] = new ObjectState(nodeId, (double[])matrix.Clone());
        if (!string.IsNullOrEmpty(nodeId))
            _nodeToGuid[nodeId] = id;
        if (!string.IsNullOrEmpty(firstSeenRecordId))
            _firstSeenRecord[id] = firstSeenRecordId;
    }

    /// <summary>
    /// After Echo scrub Activate remaps node→cache Guid: drop cache tracked entries and point
    /// each node back at the remaining Working Guid so Land/Capture chase tip objects again.
    /// </summary>
    public void DropEchoCacheIdentity(IEnumerable<Guid> cacheGuids)
    {
        if (cacheGuids is null) return;
        foreach (var id in cacheGuids)
        {
            if (!_objects.TryGetValue(id, out var state)) continue;
            _objects.Remove(id);
            if (!string.IsNullOrEmpty(state.NodeId)
                && _nodeToGuid.TryGetValue(state.NodeId, out var mapped)
                && mapped == id)
            {
                _nodeToGuid.Remove(state.NodeId);
            }
            _genesis.Remove(id);
            _firstSeenRecord.Remove(id);
            LandHiddenObjectIds.Remove(id);
        }

        // Fill only the gaps the drop opened. Rebinding every node here made the result depend on
        // dictionary order while another Echo set was still active (node could flip to a cache Guid).
        foreach (var kvp in _objects)
        {
            if (string.IsNullOrEmpty(kvp.Value.NodeId)) continue;
            if (_nodeToGuid.TryGetValue(kvp.Value.NodeId, out var bound) && _objects.ContainsKey(bound))
                continue;
            _nodeToGuid[kvp.Value.NodeId] = kvp.Key;
        }
    }

    /// <summary>Pure policy check: Echo stage must hand Working shape memory back untouched.</summary>
    internal static bool SelfTestGeomShapeParkRestore()
    {
        const uint serial = 0xEC11u;
        RemoveDocument(serial);
        var session = ForDocument(serial);
        try
        {
            session.SetGeomShape("node_a", "sha256:working_a");
            session.SetGeomShape("node_b", "sha256:working_b");
            var parked = session.SnapshotGeomShapes();

            // Scrub Activate overwrites with the past record's hashes and sees a new node.
            session.SetGeomShape("node_a", "sha256:past_a");
            session.SetGeomShape("node_c", "sha256:past_c");

            session.RestoreGeomShapes(parked);
            if (!session.TryGetGeomShape("node_a", out var a) || a != "sha256:working_a") return false;
            if (!session.TryGetGeomShape("node_b", out var b) || b != "sha256:working_b") return false;
            // Unknown-before node keeps the stage value (no data loss, next seed overwrites).
            return session.TryGetGeomShape("node_c", out _);
        }
        finally
        {
            RemoveDocument(serial);
        }
    }

    /// <summary>Pure policy check: scrub Activate remaps to cache; restore must rebind Working.</summary>
    internal static bool SelfTestEchoIdentityRemap()
    {
        const uint serial = 0xEC10u;
        RemoveDocument(serial);
        var session = ForDocument(serial);
        try
        {
            var working = Guid.Parse("11111111-1111-1111-1111-111111111111");
            var cache = Guid.Parse("22222222-2222-2222-2222-222222222222");
            const string node = "selftest-node";
            var identity = new double[]
            {
                1, 0, 0, 0,
                0, 1, 0, 0,
                0, 0, 1, 0,
                0, 0, 0, 1,
            };
            session.SetObject(working, node, identity);
            session.SetObject(cache, node, identity);
            if (!session.TryGetGuidForNode(node, out var mapped) || mapped != cache)
                return false;
            session.DropEchoCacheIdentity(new[] { cache });
            if (!session.TryGetGuidForNode(node, out mapped) || mapped != working)
                return false;
            foreach (var id in session.TrackedObjectIds)
            {
                if (id == cache) return false;
            }
            return session.TryGetObject(working, out _);
        }
        finally
        {
            RemoveDocument(serial);
        }
    }

    public void UpdateMatrix(Guid id, double[] matrix)
    {
        if (_objects.TryGetValue(id, out var state))
            state.Matrix = (double[])matrix.Clone();
    }

    public sealed class ObjectState
    {
        public ObjectState(string nodeId, double[] matrix)
        {
            NodeId = nodeId;
            Matrix = matrix;
        }

        public string NodeId { get; }
        public double[] Matrix { get; set; }
    }

    public sealed class GenesisSnapshot
    {
        public GenesisSnapshot(GeometryBase geometry, double[] matrix)
        {
            Geometry = geometry.Duplicate();
            Matrix = (double[])matrix.Clone();
        }

        public GeometryBase Geometry { get; }
        public double[] Matrix { get; }
    }
}

/// <summary>One linked part in a Mist composition (ADR-015).</summary>
public sealed class MistCompositionLink
{
    public string PartDocumentId { get; set; } = "";
    public string Label { get; set; } = "";
    public bool Visible { get; set; } = true;
}

/// <summary>Pool-realized dim object for a Trace page (not in OOO node map).</summary>
public sealed class TraceGhostEntry
{
    public Guid ObjectId { get; set; }
    public string PageId { get; set; } = "";
    public string SourceNodeId { get; set; } = "";
    public string? ContentHash { get; set; }
    public double[] Matrix { get; set; } = Array.Empty<double>();
    public string Kind { get; set; } = "brep";
    public string GeometricClass { get; set; } = "solid";
}
