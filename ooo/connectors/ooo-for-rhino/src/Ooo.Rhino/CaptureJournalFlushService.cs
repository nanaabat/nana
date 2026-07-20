using System;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>Flushes <see cref="CaptureJournal"/> to Core when healthy, then Esi outbox for each.</summary>
internal static class CaptureJournalFlushService
{
    private static readonly TimeSpan TickInterval = TimeSpan.FromSeconds(5);
    private static readonly TimeSpan[] Backoffs =
    {
        TimeSpan.FromSeconds(2),
        TimeSpan.FromSeconds(5),
        TimeSpan.FromSeconds(10),
        TimeSpan.FromSeconds(30),
    };

    private static Timer? _timer;
    private static int _running;

    public static void Start()
    {
        if (_timer is not null) return;
        _timer = new Timer(_ => _ = FlushAsync("timer"), null, TickInterval, TickInterval);
    }

    public static void Stop()
    {
        _timer?.Dispose();
        _timer = null;
    }

    public static void RequestFlush(string reason = "manual")
    {
        _ = FlushAsync(reason);
    }

    public static async Task FlushAsync(string reason = "manual")
    {
        if (Interlocked.Exchange(ref _running, 1) == 1) return;
        try
        {
            if (CoreWatchService.IsCoreDown) return;
            var plugin = OooRhinoPlugin.Instance;
            var client = plugin?.Client;
            if (client is null) return;

            var vaults = CaptureJournal.VaultIdsWithPending();
            if (vaults.Count == 0) return;

            // Confirm Core is actually up before draining.
            try
            {
                if (!await client.HealthAsync().ConfigureAwait(false))
                    return;
            }
            catch
            {
                return;
            }

            var flushed = 0;
            foreach (var vaultId in vaults)
            {
                foreach (var item in CaptureJournal.PeekOrdered(vaultId))
                {
                    try
                    {
                        using var doc = JsonDocument.Parse(item.PayloadJson);
                        var payload = doc.RootElement.Clone();
                        var resp = await client.SubmitRecordAsync(vaultId, payload).ConfigureAwait(false);
                        CaptureJournal.Remove(vaultId, item.RecordId);
                        flushed++;

                        // Mirror to Esi once Core has the record.
                        var entry = new HistoryEntry
                        {
                            RecordId = resp.RecordId ?? item.RecordId,
                            TimelineId = item.TimelineId,
                            Timestamp = DateTime.UtcNow.ToString("o"),
                            Label = item.Label ?? "queued capture",
                            Actor = "Owner",
                            Tool = "rhino_action",
                            HostTool = CadHostTool.Rhino,
                        };
                        var esiProjectId = EsiPlatformClient.ResolveEsiProjectId(vaultId, null) ?? "";
                        if (EsiPlatformClient.IsConfigured)
                        {
                            try
                            {
                                if (!string.IsNullOrWhiteSpace(esiProjectId))
                                {
                                    await EsiPlatformClient.SyncChronicleHistoryAsync(
                                            esiProjectId,
                                            null,
                                            new[] { entry },
                                            item.TimelineId == "tl_main" ? "main" : item.TimelineId)
                                        .ConfigureAwait(false);
                                }
                                else
                                {
                                    EsiChronicleOutbox.Enqueue(
                                        vaultId, "", null, item.TimelineId, entry, "flush: vault not linked");
                                }
                            }
                            catch (Exception syncEx)
                            {
                                EsiChronicleOutbox.Enqueue(
                                    vaultId, esiProjectId, null, item.TimelineId, entry, syncEx.Message);
                            }
                        }

                        // Keep in-memory heads in sync for open sessions.
                        RhinoApp.InvokeOnUiThread(new Action(() =>
                        {
                            foreach (var session in DocumentSession.ConnectedSessions())
                            {
                                if (!string.Equals(session.ProjectId, vaultId, StringComparison.Ordinal))
                                    continue;
                                session.TimelineHead = resp.TimelineHead ?? item.RecordId;
                            }
                        }));
                    }
                    catch (Exception ex)
                    {
                        CaptureJournal.MarkAttempt(
                            vaultId,
                            item.RecordId,
                            ex.Message,
                            BackoffFor(item.Attempts));
                        // Stop this vault on first failure to preserve order.
                        break;
                    }
                }
            }

            if (flushed > 0)
            {
                RhinoApp.InvokeOnUiThread(new Action(() =>
                {
                    RhinoApp.WriteLine(
                        flushed == 1
                            ? $"OOO: capture journal flushed 1 record ({reason})"
                            : $"OOO: capture journal flushed {flushed} records ({reason})");
                    HistoryPanelHost.RefreshAll();
                }));
                EsiOutboxFlushService.RequestFlush("after_journal_flush");
                CoreSyncService.RequestSync("after_journal_flush");
            }
        }
        catch
        {
            // never crash Rhino
        }
        finally
        {
            Interlocked.Exchange(ref _running, 0);
        }
    }

    private static TimeSpan BackoffFor(int attempts)
    {
        if (attempts < 0) attempts = 0;
        if (attempts >= Backoffs.Length) return Backoffs[Backoffs.Length - 1];
        return Backoffs[attempts];
    }
}
