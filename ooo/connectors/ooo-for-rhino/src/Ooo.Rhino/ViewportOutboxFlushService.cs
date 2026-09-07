using System;
using System.Threading;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

internal static class ViewportOutboxFlushService
{
    private static int _running;

    public static void RequestFlush() => _ = Task.Run(FlushAsync);

    private static async Task FlushAsync()
    {
        if (Interlocked.Exchange(ref _running, 1) != 0) return;
        try
        {
            var host = EsiPlatformClient.AppUrl;
            if (string.IsNullOrWhiteSpace(host) || OooRhinoPlugin.Instance.LocalDevOverrideActive) return;
            await EsiViewportOutbox.Default.FlushAsync(host!, async (item, recordId) =>
            {
                if (!string.Equals(host, EsiPlatformClient.AppUrl, StringComparison.OrdinalIgnoreCase))
                    throw new InvalidOperationException("Esi host changed; image retained for its original host.");
                var projectId = string.IsNullOrWhiteSpace(item.ProjectId)
                    ? EsiPlatformClient.ResolveEsiProjectId(item.VaultId, null)
                    : item.ProjectId;
                if (string.IsNullOrWhiteSpace(projectId))
                    throw new InvalidOperationException("Vault not linked; image saved for retry.");
                await EsiPlatformClient.UploadViewportAsync(projectId!, recordId, item.Png,
                    item.Label, default, item.Role, item.AppUrl).ConfigureAwait(false);
            }, IdRemapStore.ResolveRecord, (item, error) =>
            {
                if (error == null)
                {
                    OooLog.Debug($"OOO: {item.Role} still uploaded ({item.RecordId}).");
                    if (item.Attempts > 0)
                        ReportInfo($"OOO: {(item.Role == "studio" ? "Seal" : "Moment")} still synced after retry ({item.RecordId}).");
                    if (item.Role == "studio") SealChroniclePackage.ReportStillOk(item.RecordId);
                }
                else
                {
                    OooLog.Debug($"OOO: {item.Role} still saved for retry ({item.RecordId}): {error}");
                    if (item.Attempts == 0)
                        ReportInfo($"OOO: {(item.Role == "studio" ? "Seal" : "Moment")} still saved; upload will retry: {error}");
                    if (item.Role == "studio")
                        SealChroniclePackage.ReportStillFailed("saved for retry: " + error, item.RecordId);
                }
            }).ConfigureAwait(false);
        }
        catch (Exception ex) { OooLog.Debug("OOO: still retry queue: " + ex.Message); }
        finally { Interlocked.Exchange(ref _running, 0); }
    }

    private static void ReportInfo(string message) =>
        RhinoApp.InvokeOnUiThread(new Action(() => OooLog.Info(message)));
}
