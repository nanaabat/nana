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

    private static void OnDocumentChanged(object? sender, DocumentChangedEventArgs e)
    {
        var doc = e.GetDocument();
        var docKey = DocumentSession.DocumentKey(doc.PathName, doc.Title);
        var session = DocumentSession.ForDocument(docKey);
        if (session.SuppressCapture) return;
        if (OooRevitApplication.Instance.Client is null) return;

        var pending = GetPending(docKey);
        foreach (var id in e.GetAddedElementIds())
        {
            var el = doc.GetElement(id);
            if (!RevitElementUtil.IsTrackable(el)) continue;
            pending.AddedUniqueIds.Add(el!.UniqueId);
            pending.ModifiedUniqueIds.Remove(el.UniqueId);
            pending.DeletedUniqueIds.Remove(el.UniqueId);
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
            if (!RevitElementUtil.IsTrackable(el)) continue;

            if (!pending.PreChangeMatrices.ContainsKey(el!.UniqueId)
                && session.TryGetElement(el.UniqueId, out var state))
            {
                pending.PreChangeMatrices[el.UniqueId] = (double[])state.Matrix.Clone();
            }

            pending.ModifiedUniqueIds.Add(el.UniqueId);
        }

        pending.Dirty = pending.AddedUniqueIds.Count > 0
            || pending.ModifiedUniqueIds.Count > 0
            || pending.DeletedUniqueIds.Count > 0;
    }

    private static void OnIdling(object? sender, IdlingEventArgs e)
    {
        var uiApp = sender as UIApplication;
        if (uiApp?.ActiveUIDocument?.Document is not { } doc) return;

        var docKey = DocumentSession.DocumentKey(doc.PathName, doc.Title);
        if (!PendingByDoc.TryGetValue(docKey, out var pending) || !pending.Dirty) return;

        if (OooRevitFeature.AutoConnectOnEdit)
        {
            var session = DocumentSession.ForDocument(docKey);
            if (string.IsNullOrEmpty(session.ProjectId) && !ConnectService.Connect(doc, quiet: true))
            {
                e.SetRaiseWithoutDelay();
                return;
            }
        }

        if (!FlushPending(doc, docKey, pending))
            e.SetRaiseWithoutDelay();
    }

    private static bool FlushPending(Document doc, string docKey, PendingChangeSet pending)
    {
        var session = DocumentSession.ForDocument(docKey);
        var client = OooRevitApplication.Instance.Client;
        if (client is null || string.IsNullOrEmpty(session.ProjectId) || string.IsNullOrEmpty(session.TimelineHead))
            return false;

        var moves = new List<RecordBuilder.SpatialMovePayload>();
        var creates = new List<RecordBuilder.SpatialCreatePayload>();
        var removed = new List<string>();
        var materials = new List<RecordBuilder.MaterialChangePayload>();

        foreach (var uid in pending.DeletedUniqueIds.ToList())
        {
            if (!session.TryGetElement(uid, out var state)) continue;
            removed.Add(state.NodeId);
            session.RemoveElement(uid);
        }

        foreach (var uid in pending.AddedUniqueIds.ToList())
        {
            var el = doc.GetElement(uid);
            if (el is null || !RevitElementUtil.TryGetAnchorMatrix(el, out var matrix)) continue;

            var nativeRef = RecordBuilder.RevitNativeRef(uid);
            var resolved = client.ResolveNodeAsync(session.ProjectId!, nativeRef).GetAwaiter().GetResult();
            var parameters = RevitParameterCapture.Snapshot(el);
            session.SetElement(uid, resolved.NodeId, matrix, el.Id.Value, parameters);
            creates.Add(new RecordBuilder.SpatialCreatePayload(
                resolved.NodeId,
                RevitElementUtil.ElementKind(el),
                "instance",
                matrix));
        }

        foreach (var uid in pending.ModifiedUniqueIds.ToList())
        {
            if (pending.AddedUniqueIds.Contains(uid)) continue;
            var el = doc.GetElement(uid);
            if (el is null) continue;

            var newParameters = RevitParameterCapture.Snapshot(el);
            if (!RevitElementUtil.TryGetAnchorMatrix(el, out var newMatrix))
            {
                if (session.TryGetElement(uid, out var known))
                {
                    materials.AddRange(RevitParameterCapture.Diff(known.NodeId, known.Parameters, newParameters));
                    session.ReplaceParameters(uid, newParameters);
                }

                continue;
            }

            if (!session.TryGetElement(uid, out var state))
            {
                var nativeRef = RecordBuilder.RevitNativeRef(uid);
                var resolved = client.ResolveNodeAsync(session.ProjectId!, nativeRef).GetAwaiter().GetResult();
                session.SetElement(uid, resolved.NodeId, newMatrix, el.Id.Value, newParameters);
                creates.Add(new RecordBuilder.SpatialCreatePayload(
                    resolved.NodeId,
                    RevitElementUtil.ElementKind(el),
                    "instance",
                    newMatrix));
                continue;
            }

            materials.AddRange(RevitParameterCapture.Diff(state.NodeId, state.Parameters, newParameters));

            var oldMatrix = pending.PreChangeMatrices.TryGetValue(uid, out var pre)
                ? pre
                : state.Matrix;

            if (!RevitLocationUtil.MatricesEqual(oldMatrix, newMatrix))
            {
                moves.Add(new RecordBuilder.SpatialMovePayload(state.NodeId, oldMatrix, newMatrix));
                session.UpdateMatrix(uid, newMatrix);
            }

            session.ReplaceParameters(uid, newParameters);
        }

        if (moves.Count == 0 && creates.Count == 0 && removed.Count == 0 && materials.Count == 0)
        {
            ClearPending(pending);
            return true;
        }

        var recordId = RecordBuilder.MintRecordId();
        var label = BuildLabel(moves, creates, removed, materials);
        var record = RecordBuilder.SpatialBatch(
            session.ProjectId!,
            recordId,
            session.TimelineHead!,
            moves,
            creates,
            removed,
            materials,
            label,
            session.Actor,
            OooRevitFeature.ToolRef);

        try
        {
            var resp = client.SubmitRecordAsync(session.ProjectId!, record).GetAwaiter().GetResult();
            session.TimelineHead = resp.TimelineHead;
            ClearPending(pending);
            HistoryUiHost.RefreshAll();
            return true;
        }
        catch (Exception ex)
        {
            OooRevitApplication.Instance.Notify($"OOO capture failed: {ex.Message}");
            pending.Dirty = true;
            return false;
        }
    }

    private static void ClearPending(PendingChangeSet pending)
    {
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
