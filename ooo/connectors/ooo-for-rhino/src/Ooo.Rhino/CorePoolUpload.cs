using System;
using System.Threading.Tasks;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>
/// Keep modeling snappy: persist geometry to the local pool on the UI thread, then
/// upload to Core in the background. CaptureJournal flush re-uploads if Core was down.
/// </summary>
internal static class CorePoolUpload
{
    /// <summary>
    /// Store bytes locally (immediate durability) and schedule a best-effort Core pool PUT.
    /// Returns the content hash without waiting on the network.
    /// </summary>
    public static string PutLocalAndUploadAsync(OooHttpClient client, string projectId, byte[] bytes)
    {
        var (contentHash, _) = OooHttpClient.PoolAddress(bytes);
        LocalGeometryPool.Put(projectId, contentHash, bytes);
        if (string.IsNullOrWhiteSpace(projectId) || bytes.Length == 0)
            return contentHash;

        var capturedClient = client;
        var capturedProject = projectId;
        var capturedBytes = bytes;
        _ = Task.Run(async () =>
        {
            try
            {
                await capturedClient.PoolPutBestEffortAsync(capturedProject, capturedBytes)
                    .ConfigureAwait(false);
            }
            catch
            {
                // Journal flush / OfflineGapGuards retry later.
            }
        });
        return contentHash;
    }
}
