using System;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>
/// Mint a stable local NodeId from the Rhino native_ref. Capture must never wait on Core RTT
/// (Extrude / Move). Core joins on native_ref when the record is submitted or journal-flushed.
/// </summary>
internal static class OfflineNodeResolve
{
    public static ResolveNodeResponse Resolve(OooHttpClient client, string projectId, string nativeRef)
    {
        // Intentionally no sync ResolveNodeAsync here: that call was a major post-command lag source.
        _ = client;
        _ = projectId;
        return new ResolveNodeResponse
        {
            NativeRef = nativeRef,
            NodeId = LocalNodeId(nativeRef),
            Minted = true,
        };
    }

    public static string LocalNodeId(string nativeRef)
    {
        // Stable for this machine/native_ref so journaled creates stay consistent until Core remap.
        var hash = Math.Abs(nativeRef.GetHashCode());
        return $"node_local_{hash:x8}";
    }
}
