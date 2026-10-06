using System;
using System.Collections.Generic;
using System.Linq;
using Autodesk.Revit.DB;
using Autodesk.Revit.DB.Events;
using Autodesk.Revit.UI;
using Autodesk.Revit.UI.Events;
using Ooo.Client;

namespace Ooo.Revit;

/// <summary>MVP 1A/1B — capture spatial + parameter changes via DocumentChanged, debounced on Idling.</summary>
public static class CaptureService
{
    private static bool _hooked;
    private static readonly Dictionary<string, PendingChangeSet> PendingByDoc = new(StringComparer.OrdinalIgnoreCase);

    private sealed class PendingChangeSet
    {
        /// <summary>Element ids when UniqueId is not yet available during DocumentChanged.</summary>
        public HashSet<long> AddedElementIds { get; } = new();
        public HashSet<long> ModifiedElementIds { get; } = new();
        public HashSet<string> AddedUniqueIds { get; } = new(StringComparer.Ordinal);
        public HashSet<string> ModifiedUniqueIds { get; } = new(StringComparer.Ordinal);
        public HashSet<string> DeletedUniqueIds { get; } = new(StringComparer.Ordinal);
        public Dictionary<string, double[]> PreChangeMatrices { get; } = new(StringComparer.Ordinal);
        public bool Dirty { get; set; }
    }

    public static void Initialize(UIControlledApplication app)
    {
        if (_hooked) return;
        app.ControlledApplication.DocumentChanged += OnDocumentChanged;
        app.Idling += OnIdling;
        _hooked = true;
    }

    public static void Shutdown(UIControlledApplication app)
    {
        if (!_hooked) return;
        app.ControlledApplication.DocumentChanged -= OnDocumentChanged;
        app.Idling -= OnIdling;
        _hooked = false;
        PendingByDoc.Clear();
    }

    public static void TryFlushDocument(Document doc)
    {
        var docKey = DocumentSession.DocumentKey(doc.PathName, doc.Title);
        if (!PendingByDoc.TryGetValue(docKey, out var pending) || !pending.Dirty) return;
        FlushPending(doc, docKey, pending);
    }

    private static void OnDocumentChanged(object? sender, DocumentChangedEventArgs e)
    {
        var doc = e.GetDocument();
        var docKey = DocumentSession.DocumentKey(doc.PathName, doc.Title);
        var session = DocumentSession.ForDocument(docKey);
        if (session.SuppressCapture) return;

        var pending = GetPending(docKey);
        foreach (var id in e.GetAddedElementIds())
        {
            var el = doc.GetElement(id);
            if (el is not null && RevitElementUtil.IsTrackable(el))
            {
                pending.AddedUniqueIds.Add(el.UniqueId);
                pending.AddedElementIds.Remove(id.Value);
                pending.ModifiedUniqueIds.Remove(el.UniqueId);
                pending.DeletedUniqueIds.Remove(el.UniqueId);
                session.NoteElementId(el.UniqueId, el.Id.Value);
            }
            else
            {
                pending.AddedElementIds.Add(id.Value);
            }
        }

        foreach (var id in e.GetDeletedElementIds())
        {
            if (!session.TryGetUniqueIdForElementId(id.Value, out var uid)) continue;
            pending.DeletedUniqueIds.Add(uid);
            pending.AddedUniqueIds.Remove(uid);
            pending.ModifiedUniqueIds.Remove(uid);
        }

        foreach (var id in e.GetModifiedElementIds())
        {
            var el = doc.GetElement(id);
            if (el is not null && RevitElementUtil.IsTrackable(el))
            {
                if (!pending.PreChangeMatrices.ContainsKey(el.UniqueId)
                    && session.TryGetElement(el.UniqueId, out var state))
                {
                    pending.PreChangeMatrices[el.UniqueId] = (double[])state.Matrix.Clone();
                }

                pending.ModifiedUniqueIds.Add(el.UniqueId);
                pending.ModifiedElementIds.Remove(id.Value);
                session.NoteElementId(el.UniqueId, el.Id.Value);
            }
            else
            {
                pending.ModifiedElementIds.Add(id.Value);
            }
        }

        pending.Dirty = pending.AddedUniqueIds.Count > 0
            || pending.AddedElementIds.Count > 0
            || pending.ModifiedUniqueIds.Count > 0
            || pending.ModifiedElementIds.Count > 0
            || pending.DeletedUniqueIds.Count > 0;
    }

    private static void OnIdling(object? sender, IdlingEventArgs e)
    {
        var uiApp = sender as UIApplication;
        if (uiApp is null) return;

        BaselineService.ProcessNextBatch(uiApp);

        var needsRetry = false;
        foreach (var kvp in PendingByDoc.ToList())
        {
            if (!kvp.Value.Dirty) continue;

            var doc = RevitDocumentUtil.FindOpenDocument(uiApp, kvp.Key);
            if (doc is null) continue;

            if (OooRevitFeature.AutoConnectOnEdit)
            {
                var session = DocumentSession.ForDocument(kvp.Key);
                if (string.IsNullOrEmpty(session.ProjectId) && !ConnectService.Connect(doc, quiet: true))
                {
                    needsRetry = true;
                    continue;
                }
            }

            if (!FlushPending(doc, kvp.Key, kvp.Value))
                needsRetry = true;
        }

        if (needsRetry)
            e.SetRaiseWithoutDelay();
    }

    private static bool FlushPending(Document doc, string docKey, PendingChangeSet pending)
    {
        var session = DocumentSession.ForDocument(docKey);
        var client = OooRevitApplication.Instance.Client;
        if (client is null || string.IsNullOrEmpty(session.ProjectId) || string.IsNullOrEmpty(session.TimelineHead))
            return false;

        ResolveDeferredElementIds(doc, pending, session);

        var moves = new List<RecordBuilder.SpatialMovePayload>();
        var creates = new List<RecordBuilder.SpatialCreatePayload>();
        var removed = new List<string>();
        var materials = new List<RecordBuilder.MaterialChangePayload>();

        var processedAdds = new HashSet<string>(StringComparer.Ordinal);
        var processedMods = new HashSet<string>(StringComparer.Ordinal);
        var processedDeletes = new HashSet<string>(StringComparer.Ordinal);

        foreach (var uid in pending.DeletedUniqueIds.ToList())
        {
            if (!session.TryGetElement(uid, out var state))
            {
                processedDeletes.Add(uid);
                continue;
            }

            removed.Add(state.NodeId);
            session.RemoveElement(uid);
            processedDeletes.Add(uid);
        }

        foreach (var uid in pending.AddedUniqueIds.ToList())
        {
            if (!TryBuildCreate(doc, session, client, uid, creates))
            {
                OooRevitApplication.Instance.LogInfo($"OOO capture skip add {uid}");
                session.StatusHint =
                    $"{OooRevitPluginInfo.StatusPrefix} - capture pending (resolving new element)…";
                continue;
            }

            processedAdds.Add(uid);
        }

        foreach (var uid in pending.ModifiedUniqueIds.ToList())
        {
            if (pending.AddedUniqueIds.Contains(uid)) continue;
            if (TryBuildModify(doc, session, client, uid, pending, moves, creates, materials))
            {
                processedMods.Add(uid);
                continue;
            }

            var el = doc.GetElement(uid);
            if (el is not null && session.TryGetElement(uid, out _))
            {
                processedMods.Add(uid);
                continue;
            }

            OooRevitApplication.Instance.LogInfo($"OOO capture skip modify {uid}");
        }

        pending.AddedUniqueIds.RemoveWhere(processedAdds.Contains);
        pending.ModifiedUniqueIds.RemoveWhere(processedMods.Contains);
        pending.DeletedUniqueIds.RemoveWhere(processedDeletes.Contains);
        foreach (var uid in processedMods.Concat(processedAdds))
            pending.PreChangeMatrices.Remove(uid);

        pending.Dirty = pending.AddedUniqueIds.Count > 0
            || pending.AddedElementIds.Count > 0
            || pending.ModifiedUniqueIds.Count > 0
            || pending.ModifiedElementIds.Count > 0
            || pending.DeletedUniqueIds.Count > 0;

        if (moves.Count == 0 && creates.Count == 0 && removed.Count == 0 && materials.Count == 0)
            return !pending.Dirty;

        var projectId = session.ProjectId!;
        var recordId = CaptureJournal.PendingCount(projectId) > 0
            ? RecordBuilder.MintLocalRecordId()
            : RecordBuilder.MintRecordId();
        var label = BuildLabel(moves, creates, removed, materials);
        var record = RecordBuilder.SpatialBatch(
            projectId,
            recordId,
            session.TimelineHead!,
            moves,
            creates,
            removed,
            materials,
            label,
            session.Actor,
            OooRevitFeature.ToolRef,
            session.TimelineId ?? "tl_main");

        try
        {
            var resp = client.SubmitRecordAsync(projectId, record).GetAwaiter().GetResult();
            if (resp.Concurrent && !string.IsNullOrWhiteSpace(resp.AutoForkTimeline))
            {
                session.TimelineId = resp.AutoForkTimeline!;
                session.StatusHint =
                    $"{OooRevitPluginInfo.StatusPrefix} - concurrent tip; kept edit on fork {resp.AutoForkTimeline}.";
            }
            session.TimelineHead = resp.TimelineHead;
            if (string.IsNullOrWhiteSpace(session.StatusHint)
                || session.StatusHint.IndexOf("concurrent", StringComparison.OrdinalIgnoreCase) < 0)
            {
                session.StatusHint =
                    $"{OooRevitPluginInfo.StatusPrefix} - captured: {label} ({moves.Count + creates.Count + removed.Count + materials.Count} change(s)).";
            }
            ClearPending(pending);
            HistoryUiHost.RefreshAll();
            return true;
        }
        catch (Exception ex)
        {
            // Wave 8 / ADR-005: journal locally so Revit edits survive Core/network outages.
            CaptureJournal.Enqueue(
                projectId,
                recordId,
                session.TimelineId ?? "tl_main",
                session.TimelineHead,
                record,
                label,
                ex.Message);
            session.TimelineHead = recordId;
            session.StatusHint =
                $"{OooRevitPluginInfo.StatusPrefix} - queued locally ({CaptureJournal.StatusLine(projectId)}).";
            OooRevitApplication.Instance.LogInfo(session.StatusHint);
            ClearPending(pending);
            HistoryUiHost.RefreshAll();
            return true;
        }
    }

    private static bool TryBuildCreate(
        Document doc,
        DocumentSession session,
        OooHttpClient client,
        string uid,
        List<RecordBuilder.SpatialCreatePayload> creates)
    {
        var el = doc.GetElement(uid);
        if (el is null) return false;

        RevitElementUtil.TryGetAnchorMatrix(el, doc, out var matrix);
        var parameters = RevitParameterCapture.Snapshot(el);

        try
        {
            var nativeRef = RecordBuilder.RevitNativeRef(uid);
            var resolved = client.ResolveNodeAsync(session.ProjectId!, nativeRef).GetAwaiter().GetResult();
            session.SetElement(uid, resolved.NodeId, matrix, el.Id.Value, parameters);
            creates.Add(new RecordBuilder.SpatialCreatePayload(
                resolved.NodeId,
                RevitElementUtil.ElementKind(el),
                "instance",
                matrix));
            return true;
        }
        catch (Exception ex)
        {
            OooRevitApplication.Instance.LogInfo($"OOO resolve create failed [{uid}]: {ex.Message}");
            return false;
        }
    }

    private static bool TryBuildModify(
        Document doc,
        DocumentSession session,
        OooHttpClient client,
        string uid,
        PendingChangeSet pending,
        List<RecordBuilder.SpatialMovePayload> moves,
        List<RecordBuilder.SpatialCreatePayload> creates,
        List<RecordBuilder.MaterialChangePayload> materials)
    {
        var el = doc.GetElement(uid);
        if (el is null) return false;

        var newParameters = RevitParameterCapture.Snapshot(el);
        RevitElementUtil.TryGetAnchorMatrix(el, doc, out var newMatrix);

        if (!session.TryGetElement(uid, out var state))
            return TryBuildCreate(doc, session, client, uid, creates);

        var contributed = false;
        var materialChanges = RevitParameterCapture.Diff(state.NodeId, state.Parameters, newParameters);
        if (materialChanges.Count > 0)
        {
            materials.AddRange(materialChanges);
            contributed = true;
        }

        var oldMatrix = pending.PreChangeMatrices.TryGetValue(uid, out var pre)
            ? pre
            : state.Matrix;

        if (!RevitLocationUtil.MatricesEqual(oldMatrix, newMatrix))
        {
            moves.Add(new RecordBuilder.SpatialMovePayload(state.NodeId, oldMatrix, newMatrix));
            session.UpdateMatrix(uid, newMatrix);
            contributed = true;
        }

        if (contributed)
        {
            session.ReplaceParameters(uid, newParameters);
            session.NoteElementId(uid, el.Id.Value);
        }

        return contributed;
    }

    private static void ResolveDeferredElementIds(Document doc, PendingChangeSet pending, DocumentSession session)
    {
        foreach (var elementId in pending.AddedElementIds.ToList())
        {
            var el = doc.GetElement(new ElementId(elementId));
            if (el is null || !RevitElementUtil.IsTrackable(el)) continue;

            pending.AddedUniqueIds.Add(el.UniqueId);
            pending.ModifiedUniqueIds.Remove(el.UniqueId);
            pending.DeletedUniqueIds.Remove(el.UniqueId);
            pending.AddedElementIds.Remove(elementId);
            session.NoteElementId(el.UniqueId, elementId);
        }

        foreach (var elementId in pending.ModifiedElementIds.ToList())
        {
            var el = doc.GetElement(new ElementId(elementId));
            if (el is null || !RevitElementUtil.IsTrackable(el)) continue;

            if (!pending.PreChangeMatrices.ContainsKey(el.UniqueId)
                && session.TryGetElement(el.UniqueId, out var state))
            {
                pending.PreChangeMatrices[el.UniqueId] = (double[])state.Matrix.Clone();
            }

            pending.ModifiedUniqueIds.Add(el.UniqueId);
            pending.ModifiedElementIds.Remove(elementId);
            session.NoteElementId(el.UniqueId, elementId);
        }
    }

    private static void ClearPending(PendingChangeSet pending)
    {
        pending.AddedElementIds.Clear();
        pending.ModifiedElementIds.Clear();
        pending.AddedUniqueIds.Clear();
        pending.ModifiedUniqueIds.Clear();
        pending.DeletedUniqueIds.Clear();
        pending.PreChangeMatrices.Clear();
        pending.Dirty = false;
    }

    private static string BuildLabel(
        IReadOnlyList<RecordBuilder.SpatialMovePayload> moves,
        IReadOnlyList<RecordBuilder.SpatialCreatePayload> creates,
        IReadOnlyList<string> removed,
        IReadOnlyList<RecordBuilder.MaterialChangePayload> materials)
    {
        if (materials.Count > 0 && moves.Count == 0 && creates.Count == 0 && removed.Count == 0)
        {
            if (materials.Count == 1)
            {
                var prop = materials[0].Property;
                if (prop.StartsWith("param:", StringComparison.Ordinal))
                    prop = prop.Substring("param:".Length);
                return $"Change {prop}";
            }

            return $"Change {materials.Count} parameters";
        }

        if (moves.Count > 0 && creates.Count == 0 && removed.Count == 0 && materials.Count == 0)
            return moves.Count == 1 ? "Move element" : $"Move {moves.Count} elements";
        if (creates.Count > 0 && moves.Count == 0 && removed.Count == 0 && materials.Count == 0)
            return creates.Count == 1 ? "Create element" : $"Create {creates.Count} elements";
        if (removed.Count > 0 && moves.Count == 0 && creates.Count == 0 && materials.Count == 0)
            return removed.Count == 1 ? "Delete element" : $"Delete {removed.Count} elements";
        return "Edit model";
    }

    private static PendingChangeSet GetPending(string docKey)
    {
        if (!PendingByDoc.TryGetValue(docKey, out var pending))
        {
            pending = new PendingChangeSet();
            PendingByDoc[docKey] = pending;
        }

        return pending;
    }
}
