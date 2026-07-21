using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>Flushes <see cref="CaptureJournal"/> to Core when healthy, remaps ids, uploads pool blobs.</summary>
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
            EmitQueueDepth();
            OfflineGapGuards.AlertCorruptOrDiskIfNeeded();
            if (vaults.Count == 0) return;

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
            var failures = 0;
            foreach (var vaultId in vaults)
            {
                foreach (var item in CaptureJournal.PeekOrdered(vaultId))
                {
                    try
                    {
                        using var doc = JsonDocument.Parse(item.PayloadJson);
                        var payload = doc.RootElement.Clone();

                        // Pool completeness: push any local blobs referenced by the record first.
                        await UploadReferencedBlobsAsync(client, vaultId, payload).ConfigureAwait(false);

                        var resp = await client.SubmitRecordAsync(vaultId, payload).ConfigureAwait(false);
                        var serverId = string.IsNullOrWhiteSpace(resp.RecordId)
                            ? item.RecordId
                            : resp.RecordId;
                        var serverHead = string.IsNullOrWhiteSpace(resp.TimelineHead)
                            ? serverId
                            : resp.TimelineHead;

                        if (!string.Equals(item.RecordId, serverId, StringComparison.Ordinal))
                        {
                            IdRemapStore.RememberRecord(vaultId, item.RecordId, serverId);
                            CaptureJournal.RemapPendingReferences(vaultId, item.RecordId, serverId);
                        }

                        if (resp.Concurrent
                            && !string.IsNullOrWhiteSpace(resp.AutoForkTimeline))
                        {
                            EsiPlatformClient.EmitFireAndForget("offline.concurrent_fork", new Dictionary<string, object>
                            {
                                ["vault_id"] = vaultId,
                                ["record_id"] = serverId,
                                ["auto_fork_timeline"] = resp.AutoForkTimeline!,
                                ["source"] = "journal_flush",
                            });
                        }

                        CaptureJournal.Remove(vaultId, item.RecordId);
                        flushed++;

                        var entry = new HistoryEntry
                        {
                            RecordId = serverId,
                            TimelineId = resp.Concurrent && !string.IsNullOrWhiteSpace(resp.AutoForkTimeline)
                                ? resp.AutoForkTimeline!
                                : item.TimelineId,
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
                                            entry.TimelineId == "tl_main" ? "main" : entry.TimelineId)
                                        .ConfigureAwait(false);
                                }
                                else
                                {
                                    EsiChronicleOutbox.Enqueue(
                                        vaultId, "", null, entry.TimelineId, entry, "flush: vault not linked");
                                }
                            }
                            catch (Exception syncEx)
                            {
                                EsiChronicleOutbox.Enqueue(
                                    vaultId, esiProjectId, null, entry.TimelineId, entry, syncEx.Message);
                            }
                        }

                        var localId = item.RecordId;
                        var forkTl = resp.AutoForkTimeline;
                        var forkedFrom = resp.ForkedFrom;
                        var wasConcurrent = resp.Concurrent;
                        RhinoApp.InvokeOnUiThread(new Action(() =>
                        {
                            foreach (var session in DocumentSession.ConnectedSessions())
                            {
                                if (!string.Equals(session.ProjectId, vaultId, StringComparison.Ordinal))
                                    continue;
                                if (wasConcurrent && !string.IsNullOrWhiteSpace(forkTl))
                                {
                                    session.TimelineId = forkTl!;
                                    OfflineGapGuards.NotifyConcurrentFork(session, forkTl!, forkedFrom);
                                }
                                ApplyRemapToSession(session, localId, serverId, serverHead);
                            }
                        }));
                    }
                    catch (Exception ex)
                    {
                        failures++;
                        CaptureJournal.MarkAttempt(
                            vaultId,
                            item.RecordId,
                            ex.Message,
                            BackoffFor(item.Attempts));
                        OfflineGapGuards.HandleFlushAuthOrRevoke(vaultId, ex.Message);
                        EsiPlatformClient.EmitFireAndForget("offline.journal_flush_failed", new Dictionary<string, object>
                        {
                            ["vault_id"] = vaultId,
                            ["record_id"] = item.RecordId,
                            ["error"] = Truncate(ex.Message, 120),
                            ["attempts"] = item.Attempts + 1,
                            ["reason"] = reason,
                        });
                        break;
                    }
                }
            }

            if (flushed > 0)
            {
                EsiPlatformClient.EmitFireAndForget("offline.journal_flushed", new Dictionary<string, object>
                {
                    ["count"] = flushed,
                    ["reason"] = reason,
                });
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

            if (failures > 0)
                EmitQueueDepth();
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

    private static void ApplyRemapToSession(
        DocumentSession session,
        string localId,
        string serverId,
        string serverHead)
    {
        if (string.Equals(session.TimelineHead, localId, StringComparison.Ordinal))
            session.TimelineHead = serverHead;
        else if (!string.IsNullOrWhiteSpace(session.TimelineHead)
                 && session.TimelineHead!.StartsWith("rec_local_", StringComparison.Ordinal))
            session.TimelineHead = IdRemapStore.ResolveRecord(session.ProjectId!, session.TimelineHead);

        if (string.Equals(session.ViewingRecordId, localId, StringComparison.Ordinal))
            session.ViewingRecordId = serverId;
        if (string.Equals(session.LandedRecordId, localId, StringComparison.Ordinal))
            session.LandedRecordId = serverId;
        if (string.Equals(session.SyncedRecordId, localId, StringComparison.Ordinal))
            session.SyncedRecordId = serverId;
        if (string.IsNullOrWhiteSpace(session.TimelineHead)
            || session.TimelineHead.StartsWith("rec_local_", StringComparison.Ordinal))
            session.TimelineHead = serverHead;
    }

    private static async Task UploadReferencedBlobsAsync(
        OooHttpClient client,
        string vaultId,
        JsonElement payload)
    {
        foreach (var hash in CollectContentHashes(payload))
        {
            try
            {
                if (await client.PoolHasAsync(vaultId, hash).ConfigureAwait(false))
                    continue;
            }
            catch
            {
                // treat as missing
            }

            if (!LocalGeometryPool.TryGet(vaultId, hash, out var bytes) || bytes.Length == 0)
                continue;

            try
            {
                await client.PoolPutAsync(vaultId, bytes).ConfigureAwait(false);
            }
            catch (Exception ex)
            {
                OooLog.Debug($"OOO: pool upload during journal flush failed for {hash}: {ex.Message}");
            }
        }
    }

    private static IEnumerable<string> CollectContentHashes(JsonElement el)
    {
        var found = new HashSet<string>(StringComparer.Ordinal);
        Walk(el, found);
        return found;

        static void Walk(JsonElement node, HashSet<string> set)
        {
            switch (node.ValueKind)
            {
                case JsonValueKind.Object:
                    foreach (var prop in node.EnumerateObject())
                    {
                        if (string.Equals(prop.Name, "content_hash", StringComparison.Ordinal)
                            && prop.Value.ValueKind == JsonValueKind.String)
                        {
                            var h = prop.Value.GetString();
                            if (!string.IsNullOrWhiteSpace(h)) set.Add(h!);
                        }
                        else
                        {
                            Walk(prop.Value, set);
                        }
                    }
                    break;
                case JsonValueKind.Array:
                    foreach (var child in node.EnumerateArray())
                        Walk(child, set);
                    break;
            }
        }
    }

    private static void EmitQueueDepth()
    {
        var journal = CaptureJournal.PendingCount();
        var outbox = EsiChronicleOutbox.PendingCount();
        if (journal == 0 && outbox == 0) return;
        EsiPlatformClient.EmitFireAndForget("offline.queue_depth", new Dictionary<string, object>
        {
            ["journal"] = journal,
            ["outbox"] = outbox,
            ["total"] = journal + outbox,
        });
    }

    private static TimeSpan BackoffFor(int attempts)
    {
        if (attempts < 0) attempts = 0;
        if (attempts >= Backoffs.Length) return Backoffs[Backoffs.Length - 1];
        return Backoffs[attempts];
    }

    private static string Truncate(string? s, int max)
    {
        if (string.IsNullOrEmpty(s)) return "";
        return s!.Length <= max ? s : s.Substring(0, max);
    }
}
