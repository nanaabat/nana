using System;
using System.Collections.Generic;
using Rhino;
using Rhino.DocObjects;

namespace Ooo.Rhino;

/// <summary>
/// Durable Rhino object GUID to OOO node binding. The stamp travels inside the .3dm so reconnect can
/// rebind an existing object to the node already alive in History instead of minting a second node.
/// </summary>
internal static class OooObjectIdentity
{
    internal const string UserKey = "ooo_node_id";

    internal static string? Read(RhinoObject obj)
    {
        try
        {
            var value = obj.Attributes.GetUserString(UserKey);
            return IsNodeId(value) ? value : null;
        }
        catch
        {
            return null;
        }
    }

    internal static void Stamp(RhinoDoc? doc, DocumentSession session, RhinoObject obj, string nodeId)
    {
        if (doc is null || !IsNodeId(nodeId)) return;
        if (string.Equals(Read(obj), nodeId, StringComparison.Ordinal)) return;

        try
        {
            var attrs = obj.Attributes.Duplicate();
            attrs.SetUserString(UserKey, nodeId);
            using (CaptureMute.Begin(session))
                doc.Objects.ModifyAttributes(obj, attrs, quiet: true);
        }
        catch
        {
            // Identity persistence is best-effort; the legacy local-id fallback still protects
            // previously captured files when their historical node can be identified safely.
        }
    }

    /// <summary>
    /// Select only an identity that is already alive at the saved/history record. A unique persisted
    /// stamp wins; legacy files may fall back to their historical node_local id. Claimed nodes prevent
    /// copied user text or a hash collision from binding two Rhino objects to one OOO entity.
    /// </summary>
    internal static string? ChooseExistingNode(
        string? stampedNodeId,
        bool stampIsUnique,
        string legacyLocalNodeId,
        ISet<string> aliveNodes,
        ISet<string> claimedNodes)
    {
        if (stampIsUnique
            && IsNodeId(stampedNodeId)
            && aliveNodes.Contains(stampedNodeId!)
            && !claimedNodes.Contains(stampedNodeId!))
            return stampedNodeId;

        if (IsNodeId(legacyLocalNodeId)
            && aliveNodes.Contains(legacyLocalNodeId)
            && !claimedNodes.Contains(legacyLocalNodeId))
            return legacyLocalNodeId;

        return null;
    }

    internal static bool SelfTestReconnectSelection()
    {
        var alive = new HashSet<string>(StringComparer.Ordinal)
        {
            "node_local_saved",
            "node_local_legacy",
        };
        var claimed = new HashSet<string>(StringComparer.Ordinal);

        var saved = ChooseExistingNode(
            "node_local_saved", true, "node_local_other", alive, claimed);
        if (!string.Equals(saved, "node_local_saved", StringComparison.Ordinal)) return false;
        claimed.Add(saved!);

        var legacy = ChooseExistingNode(
            "node_stale", true, "node_local_legacy", alive, claimed);
        if (!string.Equals(legacy, "node_local_legacy", StringComparison.Ordinal)) return false;
        claimed.Add(legacy!);

        var duplicateStamp = ChooseExistingNode(
            "node_local_saved", false, "node_local_missing", alive, claimed);
        if (duplicateStamp is not null) return false;

        var alreadyClaimed = ChooseExistingNode(
            "node_local_saved", true, "node_local_legacy", alive, claimed);
        return alreadyClaimed is null;
    }

    private static bool IsNodeId(string? value) =>
        !string.IsNullOrWhiteSpace(value)
        && value!.StartsWith("node_", StringComparison.Ordinal);
}
