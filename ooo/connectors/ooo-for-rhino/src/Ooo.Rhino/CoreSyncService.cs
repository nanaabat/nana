using System;
using System.Threading;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>ADR-005 push/pull against canonical Core after journal flush / Connect (dc).</summary>
internal static class CoreSyncService
{
    private static int _running;

    public static void RequestSync(string reason = "manual")
    {
        _ = SyncConnectedAsync(reason);
    }

    public static async Task SyncConnectedAsync(string reason = "manual")
    {
        if (Interlocked.Exchange(ref _running, 1) == 1) return;
        try
        {
            if (CoreWatchService.IsCoreDown) return;
            var plugin = OooRhinoPlugin.Instance;
            var client = plugin?.Client;
            if (client is null) return;

            foreach (var session in DocumentSession.ConnectedSessions())
            {
                var vaultId = session.ProjectId;
                if (string.IsNullOrWhiteSpace(vaultId)) continue;
                if (CaptureJournal.PendingCount(vaultId) > 0) continue; // flush journal first

                var timeline = string.IsNullOrWhiteSpace(session.TimelineId)
                    ? "tl_main"
                    : session.TimelineId!;
                var peerId = SyncCursorFile.PeerId;
                var since = SyncCursorFile.Get(vaultId!, timeline);

                try
                {
                    var pull = await client.SyncPullAsync(vaultId!, new SyncPullRequest
                    {
                        PeerId = peerId,
                        TimelineId = timeline,
                        SinceCursor = since,
                    }).ConfigureAwait(false);

                    if (!string.IsNullOrWhiteSpace(pull.Cursor))
                        SyncCursorFile.Set(vaultId!, timeline, pull.Cursor);

                    // Push is a no-op when local journal is empty — local Core already has our records.
                    // When talking to a remote canonical Core, callers pass that client base URL.
                    var push = await client.SyncPushAsync(vaultId!, new SyncPushRequest
                    {
                        PeerId = peerId,
                        TimelineId = timeline,
                        Records = Array.Empty<System.Text.Json.JsonElement>(),
                    }).ConfigureAwait(false);

                    if (!string.IsNullOrWhiteSpace(pull.Cursor) || push.AcceptedRecordIds.Length > 0)
                    {
                        RhinoApp.InvokeOnUiThread(new Action(() =>
                        {
                            OooLog.Debug(
                                $"OOO sync ({reason}): pull cursor={pull.Cursor ?? "none"} "
                                + $"push accepted={push.AcceptedRecordIds.Length}");
                            HistoryPanelHost.RefreshAfterCaptureFlush();
                        }));
                    }
                }
                catch (Exception ex)
                {
                    OooLog.Debug($"OOO sync skipped ({reason}): {ex.Message}");
                }
            }
        }
        finally
        {
            Interlocked.Exchange(ref _running, 0);
        }
    }
}
