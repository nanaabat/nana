using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using Ooo.Client;

namespace Ooo.Revit;

/// <summary>Per-Revit-document OOO state.</summary>
public sealed class DocumentSession
{
    private static readonly ConcurrentDictionary<string, DocumentSession> ByDoc = new(StringComparer.OrdinalIgnoreCase);

    public string? ProjectId { get; set; }
    public string? EsiProjectId { get; set; }
    public string? EsiProjectUrl { get; set; }
    public string? MembershipRole { get; set; }
    public string? ConnectedDocumentPath { get; set; }
    public string TimelineId { get; set; } = "tl_main";
    public string? TimelineHead { get; set; }
    public string? SyncedRecordId { get; set; }
    public string Actor { get; set; } = Environment.UserName;
    public string? ViewingRecordId { get; set; }
    public string? LandedRecordId { get; set; }
    public bool SuppressCapture { get; set; }

    /// <summary>One-line status for the History panel (no modal dialogs).</summary>
    public string? StatusHint { get; set; }

    /// <summary>Element ids temporarily hidden during history preview (per active view).</summary>
    public HashSet<long> PreviewHiddenElementIds { get; } = new();

    public void ClearPreviewHidden() => PreviewHiddenElementIds.Clear();

    private readonly Dictionary<string, ElementState> _byUniqueId = new(StringComparer.Ordinal);
    private readonly Dictionary<string, string> _nodeToUniqueId = new(StringComparer.Ordinal);
    private readonly Dictionary<long, string> _elementIdToUniqueId = new();

    public static string DocumentKey(string? pathName, string title) =>
        string.IsNullOrWhiteSpace(pathName) ? $"untitled:{title}" : pathName;

    public static DocumentSession ForDocument(string docKey) =>
        ByDoc.GetOrAdd(docKey, _ => new DocumentSession());

    public static void RemoveDocument(string docKey) => ByDoc.TryRemove(docKey, out _);

    public IEnumerable<string> TrackedUniqueIds => _byUniqueId.Keys;

    public bool TryGetElement(string uniqueId, out ElementState state) =>
        _byUniqueId.TryGetValue(uniqueId, out state!);

    public bool TryGetUniqueIdForNode(string nodeId, out string uniqueId) =>
        _nodeToUniqueId.TryGetValue(nodeId, out uniqueId!);

    public void SetElement(
        string uniqueId,
        string nodeId,
        double[] matrix,
        long elementId = 0,
        Dictionary<string, string>? parameters = null)
    {
        var state = new ElementState(nodeId, (double[])matrix.Clone());
        if (parameters is not null)
        {
            foreach (var kvp in parameters)
                state.Parameters[kvp.Key] = kvp.Value;
        }

        _byUniqueId[uniqueId] = state;
        _nodeToUniqueId[nodeId] = uniqueId;
        if (elementId != 0)
            _elementIdToUniqueId[elementId] = uniqueId;
    }

    public void SetElement(string uniqueId, string nodeId, double[] matrix, long elementId = 0) =>
        SetElement(uniqueId, nodeId, matrix, elementId, null);

    public void RemoveElement(string uniqueId)
    {
        if (_byUniqueId.TryGetValue(uniqueId, out var state))
            _nodeToUniqueId.Remove(state.NodeId);
        _byUniqueId.Remove(uniqueId);
        var staleIds = new List<long>();
        foreach (var kvp in _elementIdToUniqueId)
        {
            if (kvp.Value == uniqueId) staleIds.Add(kvp.Key);
        }
        foreach (var id in staleIds)
            _elementIdToUniqueId.Remove(id);
    }

    public bool TryGetUniqueIdForElementId(long elementId, out string uniqueId) =>
        _elementIdToUniqueId.TryGetValue(elementId, out uniqueId!);

    public void UpdateMatrix(string uniqueId, double[] matrix)
    {
        if (_byUniqueId.TryGetValue(uniqueId, out var state))
            state.Matrix = (double[])matrix.Clone();
    }

    public void ReplaceParameters(string uniqueId, IReadOnlyDictionary<string, string> parameters)
    {
        if (!_byUniqueId.TryGetValue(uniqueId, out var state)) return;
        state.Parameters.Clear();
        foreach (var kvp in parameters)
            state.Parameters[kvp.Key] = kvp.Value;
    }

    public void NoteElementId(string uniqueId, long elementId)
    {
        if (elementId == 0) return;
        _elementIdToUniqueId[elementId] = uniqueId;
    }

    public sealed class ElementState
    {
        public ElementState(string nodeId, double[] matrix)
        {
            NodeId = nodeId;
            Matrix = matrix;
        }

        public string NodeId { get; }
        public double[] Matrix { get; set; }
        public Dictionary<string, string> Parameters { get; } = new(StringComparer.Ordinal);
    }
}
