using System;
using System.Net.Http;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>Resolve NodeId via Core, or mint a stable local id when Core is unreachable.</summary>
internal static class OfflineNodeResolve
{
    public static ResolveNodeResponse Resolve(OooHttpClient client, string projectId, string nativeRef)
    {
        if (!CoreWatchService.IsCoreDown)
        {
            try
            {
                return client.ResolveNodeAsync(projectId, nativeRef).GetAwaiter().GetResult();
            }
            catch (HttpRequestException)
            {
                // fall through to local
            }
            catch (Exception ex) when (IsTransport(ex))
            {
                // fall through
            }
        }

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

    private static bool IsTransport(Exception ex)
    {
        var msg = ex.Message ?? "";
        return msg.IndexOf("connection", StringComparison.OrdinalIgnoreCase) >= 0
               || msg.IndexOf("refused", StringComparison.OrdinalIgnoreCase) >= 0
               || msg.IndexOf("unreachable", StringComparison.OrdinalIgnoreCase) >= 0;
    }
}
