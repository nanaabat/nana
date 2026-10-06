using System;
using System.Collections.Generic;
using System.IO;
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
    /// <summary>Quiet window after EndCommand before starting Core flush (modeling zero-lag).</summary>
    private static readonly TimeSpan DebounceInterval = TimeSpan.FromSeconds(2);
    private static readonly TimeSpan[] Backoffs =
    {
        TimeSpan.FromSeconds(2),
        TimeSpan.FromSeconds(5),
        TimeSpan.FromSeconds(10),
        TimeSpan.FromSeconds(30),
    };

    private static Timer? _timer;
    private static Timer? _debounceTimer;
    private static int _running;
    private static string _debounceReason = "end_command";

    public static void Start()
    {
        if (_timer is not null) return;
        _timer = new Timer(_ => _ = FlushAsync("timer"), null, TickInterval, TickInterval);
    }

    public static void Stop()
    {
        _timer?.Dispose();
        _timer = null;
        _debounceTimer?.Dispose();
        _debounceTimer = null;
    }

    /// <summary>Immediate flush (Retry, Connect recover, Save). Not for EndCommand.</summary>
    public static void RequestFlush(string reason = "manual")
    {
        _debounceTimer?.Change(Timeout.Infinite, Timeout.Infinite);
        _ = FlushAsync(reason);
    }

    /// <summary>
    /// Coalesce EndCommand flushes: wait until modeling is quiet, then one flush.
    /// Prevents Core HTTP + History RefreshAll after every Extrude/Move.
    /// </summary>
    public static void RequestFlushDebounced(string reason = "end_command")
    {
        _debounceReason = reason;
        if (_debounceTimer is null)
        {
            _debounceTimer = new Timer(
                _ => _ = FlushAsync(_debounceReason),
                null,
                (int)DebounceInterval.TotalMilliseconds,
                Timeout.Infinite);
            return;
        }

        _debounceTimer.Change((int)DebounceInterval.TotalMilliseconds, Timeout.Infinite);
    }

    public static async Task FlushAsync(string reason = "manual")
    {
        if (Interlocked.Exchange(ref _running, 1) == 1) return;
        try
        {
            if (CoreWatchService.IsCoreDown) return;
            // Vault missing / AccessPaused: keep journal locally; never spam Core 404.
            if (VaultReachability.IsVaultMissing) return;
            var plugin = OooRhinoPlugin.Instance;
            var client = plugin?.Client;
            if (client is null) return;
            var localDevOverride = plugin?.LocalDevOverrideActive == true;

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

            // Remint hosted Core bearer before flush. Stale Core JWT looks like "sign-in expired"
            // even when ~/.esi access/refresh tokens are fine (Retry sync used to skip remint).
            var remintOk = false;
            if (EsiPlatformClient.IsConfigured && !localDevOverride)
            {
                try
                {
                    var gate = await EsiPlatformClient.EnsureConnectAllowedAsync().ConfigureAwait(false);
                    if (gate.Ok && !string.IsNullOrWhiteSpace(gate.CoreToken))
                    {
                        client.SetBearerToken(gate.CoreToken);
                        DocumentSession.ClearAccessPause();
                        remintOk = true;
                    }
                    else if (gate.AccessDenied)
                    {
                        OfflineGapGuards.HandleFlushAuthOrRevoke(
                            vaults[0],
                            gate.Message ?? "Esi session expired",
                            remintSucceededThisCycle: false);
                        return;
                    }
                }
                catch
                {
                    // Keep trying with the existing bearer; item-level errors still surface.
                }
            }

            var flushed = 0;
            var failures = 0;
            var connectedIds = new HashSet<string>(
                DocumentSession.ConnectedSessions()
                    .Select(s => s.ProjectId ?? "")
                    .Where(id => !string.IsNullOrWhiteSpace(id)),
                StringComparer.Ordinal);
            // Connected sheet first; orphan AppData journals must not starve or mislabel auth.
            var orderedVaults = vaults
                .OrderByDescending(v => connectedIds.Contains(v))
                .ToList();
            foreach (var vaultId in orderedVaults)
            {
                if (OfflineGapGuards.IsOrphanFlushPaused(vaultId))
                    continue;

                // Soft-paused vaults stay journal-only until Retry sync / Connect (dc).
                if (DocumentSession.ConnectedSessions().Any(s =>
                        string.Equals(s.ProjectId, vaultId, StringComparison.Ordinal)
                        && s.AccessPaused))
                    continue;

                if (connectedIds.Contains(vaultId))
                    OfflineGapGuards.ClearOrphanFlushPause(vaultId);

                foreach (var item in CaptureJournal.PeekOrdered(vaultId))
                {
                    try
                    {
                        using var doc = JsonDocument.Parse(item.PayloadJson);
                        var payload = doc.RootElement.Clone();

                        // Pool completeness: push any local blobs referenced by the record first.
                        await UploadReferencedBlobsAsync(client, vaultId, payload).ConfigureAwait(false);

                        var resp = await client.SubmitRecordAsync(vaultId, payload).ConfigureAwait(false);

                        // ADR-006: Core may auto-create tl_concurrent_* when predecessor is stale.
                        // Solo Echo must never adopt that fork (Seal / modeling / Land are not BranchExplore).
                        // Mist live (or already on a concurrent line) may keep the fork.
                        var acceptConcurrentFork = false;
                        if (resp.Concurrent && !string.IsNullOrWhiteSpace(resp.AutoForkTimeline))
                        {
                            var mistMayAccept = DocumentSession.ConnectedSessions().Any(s =>
                                string.Equals(s.ProjectId, vaultId, StringComparison.Ordinal)
                                && OfflineRecordSubmit.ShouldAcceptConcurrentFork(s));

                            var ignoredFork = resp.AutoForkTimeline!;
                            // Always mint a new id: Core already stored the first id on concurrent_*.
                            var rebased = await TryRebaseJournalItemAsync(
                                client, vaultId, item, payload, resp, mintNewRecordId: true)
                                .ConfigureAwait(false);
                            if (rebased is not null)
                            {
                                resp = rebased;
                                OooLog.Info(
                                    "OOO: rebased capture onto tip (kept "
                                    + $"{StripTl(item.TimelineId)}, ignored {StripTl(ignoredFork)}).");
                            }
                            else if (mistMayAccept)
                            {
                                acceptConcurrentFork = true;
                                EsiPlatformClient.EmitFireAndForget("offline.concurrent_fork", new Dictionary<string, object>
                                {
                                    ["vault_id"] = vaultId,
                                    ["record_id"] = resp.RecordId ?? item.RecordId,
                                    ["auto_fork_timeline"] = ignoredFork,
                                    ["source"] = "journal_flush_mist",
                                });
                            }
                            else
                            {
                                // Solo: rewrite journal onto tip with a fresh id, retry later.
                                // Never adopt tl_concurrent_* (Seal / modeling are not BranchExplore).
                                var tip = resp.OriginalTimelineHead;
                                var originalTimeline = resp.OriginalTimeline
                                    ?? item.TimelineId
                                    ?? "tl_main";
                                try
                                {
                                    var hist = await client.GetHistoryAsync(vaultId, originalTimeline)
                                        .ConfigureAwait(false);
                                    if (!string.IsNullOrWhiteSpace(hist.TimelineHead))
                                        tip = hist.TimelineHead;
                                }
                                catch
                                {
                                    // keep OriginalTimelineHead
                                }

                                var retryId = item.RecordId;
                                var oldLocalId = item.RecordId;
                                if (!string.IsNullOrWhiteSpace(tip)
                                    && !originalTimeline.StartsWith("tl_concurrent_", StringComparison.Ordinal))
                                {
                                    retryId = RecordBuilder.MintLocalRecordId();
                                    var rewritten = WithPredecessorTimelineAndId(
                                        payload, tip!, originalTimeline, retryId);
                                    CaptureJournal.ReplacePayload(
                                        vaultId,
                                        oldLocalId,
                                        retryId,
                                        originalTimeline,
                                        tip,
                                        rewritten);
                                    IdRemapStore.RememberRecord(vaultId, oldLocalId, retryId);
                                    CaptureJournal.RemapPendingReferences(vaultId, oldLocalId, retryId);
                                    SheetMomentStore.RemapRecord(vaultId, oldLocalId, retryId);
                                    SelfLearnService.RemapRecord(vaultId, oldLocalId, retryId);
                                    SealStore.RemapRecord(vaultId, oldLocalId, retryId);
                                    RhinoApp.InvokeOnUiThread(new Action(() =>
                                    {
                                        foreach (var session in DocumentSession.ConnectedSessions())
                                        {
                                            if (!string.Equals(session.ProjectId, vaultId, StringComparison.Ordinal))
                                                continue;
                                            OfflineRecordSubmit.ReturnSoloToWriteTimeline(session, "concurrent_reject");
                                            // Keep session tip on the rewritten journal id (not Core tip).
                                            ApplyRemapToSession(
                                                session, oldLocalId, retryId, retryId, advanceTimelineHead: true);
                                        }
                                    }));
                                }

                                CaptureJournal.MarkAttempt(
                                    vaultId,
                                    retryId,
                                    "solo rebase after concurrent; retry on tip",
                                    BackoffFor(item.Attempts));
                                EsiPlatformClient.EmitFireAndForget("offline.concurrent_fork_solo_rejected", new Dictionary<string, object>
                                {
                                    ["vault_id"] = vaultId,
                                    ["record_id"] = oldLocalId,
                                    ["auto_fork_timeline"] = ignoredFork,
                                    ["source"] = "journal_flush",
                                });
                                OooLog.Info(
                                    "OOO: ignored auto concurrent fork "
                                    + $"{StripTl(ignoredFork)} - solo stays on "
                                    + $"{StripTl(item.TimelineId)}. Retrying flush on tip.");
                                failures++;
                                break;
                            }
                        }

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
                            SheetMomentStore.RemapRecord(vaultId, item.RecordId, serverId);
                            SelfLearnService.RemapRecord(vaultId, item.RecordId, serverId);
                            SealStore.RemapRecord(vaultId, item.RecordId, serverId);
                            SealChroniclePackage.RemapArmedRecord(item.RecordId, serverId);
                        }

                        CaptureJournal.Remove(vaultId, item.RecordId);
                        flushed++;

                        // Solo never chronicles onto tl_concurrent_* even if Core forked once.
                        var entryTimeline = acceptConcurrentFork
                            && !string.IsNullOrWhiteSpace(resp.AutoForkTimeline)
                            ? resp.AutoForkTimeline!
                            : (item.TimelineId ?? "tl_main");
                        if (!acceptConcurrentFork
                            && entryTimeline.StartsWith("tl_concurrent_", StringComparison.Ordinal))
                            entryTimeline = "tl_main";
                        string? sheetKey = null;
                        if (!SheetMomentStore.TryGetSheetId(vaultId, serverId, out sheetKey)
                            || string.IsNullOrWhiteSpace(sheetKey))
                        {
                            SheetMomentStore.TryGetSheetId(vaultId, item.RecordId, out sheetKey);
                        }
                        var laneSession = DocumentSession.ConnectedSessions()
                            .FirstOrDefault(s =>
                                string.Equals(s.ProjectId, vaultId, StringComparison.Ordinal));
                        var actor = !string.IsNullOrWhiteSpace(laneSession?.Actor)
                            ? laneSession!.Actor
                            : "Owner";
                        var branchLabel = laneSession is not null
                            ? BranchService.ChronicleBranchLabel(vaultId, entryTimeline)
                            : (entryTimeline == "tl_main" ? "main" : entryTimeline);
                        var entry = new HistoryEntry
                        {
                            RecordId = serverId,
                            TimelineId = entryTimeline,
                            Timestamp = DateTime.UtcNow.ToString("o"),
                            Label = item.Label ?? "queued capture",
                            Actor = actor,
                            Tool = "rhino_action",
                            HostTool = CadHostTool.Rhino,
                            SheetKey = sheetKey,
                        };
                        var esiProjectId = await EsiVaultLinkEnsure
                            .EnsureEsiProjectIdAsync(vaultId, item.Label, session: null)
                            .ConfigureAwait(false) ?? "";
                        if (EsiPlatformClient.IsConfigured && !localDevOverride)
                        {
                            try
                            {
                                if (!string.IsNullOrWhiteSpace(esiProjectId))
                                {
                                    await EsiPlatformClient.SyncChronicleHistoryAsync(
                                            esiProjectId,
                                            null,
                                            new[] { entry },
                                            branchLabel)
                                        .ConfigureAwait(false);
                                    // Journal-first skips AfterRecord, so this is the only
                                    // path that writes ooo_moments. Without it Esi Open Seal
                                    // shows the tip Seal and none of the leading moments.
                                    try
                                    {
                                        await EsiPlatformClient.SyncMomentAsync(
                                                vaultId,
                                                serverId,
                                                entryTimeline,
                                                entry.Label,
                                                entry.Actor,
                                                entry.Tool,
                                                entry.TimelineId == "tl_main" ? "main" : branchLabel,
                                                entry.HostTool,
                                                entry.SheetKey)
                                            .ConfigureAwait(false);
                                    }
                                    catch (Exception momentEx)
                                    {
                                        EsiChronicleOutbox.Enqueue(
                                            vaultId,
                                            esiProjectId,
                                            null,
                                            entry.TimelineId,
                                            entry,
                                            momentEx.Message);
                                    }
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
                        var switchToFork = acceptConcurrentFork;
                        var flushLabel = entry.Label;
                        var flushRecordId = serverId;
                        RhinoApp.InvokeOnUiThread(new Action(() =>
                        {
                            foreach (var session in DocumentSession.ConnectedSessions())
                            {
                                if (!string.Equals(session.ProjectId, vaultId, StringComparison.Ordinal))
                                    continue;
                                // HARD LOCK: only Mist / already-on-concurrent may switch TimelineId.
                                var mistFork = switchToFork
                                    && !string.IsNullOrWhiteSpace(forkTl)
                                    && OfflineRecordSubmit.ShouldAcceptConcurrentFork(session);
                                if (mistFork)
                                {
                                    session.TimelineId = forkTl!;
                                    OfflineGapGuards.NotifyConcurrentFork(session, forkTl!, forkedFrom);
                                }
                                else if (OfflineRecordSubmit.IsAutoConcurrentTimeline(session.TimelineId)
                                         && !OfflineRecordSubmit.ShouldAcceptConcurrentFork(session))
                                {
                                    OfflineRecordSubmit.ReturnSoloToWriteTimeline(session, "flush");
                                }

                                // Advance tip unless Mist kept a concurrent fork we did not switch onto.
                                ApplyRemapToSession(
                                    session, localId, serverId, serverHead,
                                    advanceTimelineHead: !switchToFork || mistFork);
                            }

                            // Chronicle PNGs: journal path never hit PostRecordWork.Schedule.
                            // Attach to the flushed moment id (not only the timeline head).
                            // Coalesce on Idle after remap so client_event_id matches Esi.
                            if (DocumentSession.TrySerialForProject(vaultId, out var docSerial))
                            {
                                ViewportIdleService.ScheduleAfterFlush(
                                    docSerial,
                                    vaultId,
                                    flushRecordId!,
                                    flushLabel);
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
                        OfflineGapGuards.HandleFlushAuthOrRevoke(
                            vaultId, ex.Message, remintSucceededThisCycle: remintOk);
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
                    OooLog.Debug(
                        flushed == 1
                            ? $"OOO: capture journal flushed 1 record ({reason})"
                            : $"OOO: capture journal flushed {flushed} records ({reason})");
                    // Defer remote GetHistory/GetProject/Esi moments — those used to run on the
                    // Rhino UI thread right after every Move and freeze modeling.
                    HistoryPanelHost.RefreshAfterCaptureFlush();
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

    private static async Task<SubmitRecordResponse?> TryRebaseJournalItemAsync(
        OooHttpClient client,
        string vaultId,
        CaptureJournal.Item item,
        JsonElement payload,
        SubmitRecordResponse first,
        bool mintNewRecordId = false)
    {
        var originalTimeline = first.OriginalTimeline
            ?? item.TimelineId
            ?? "tl_main";
        if (originalTimeline.StartsWith("tl_concurrent_", StringComparison.Ordinal))
            return null;

        string? tip = first.OriginalTimelineHead;
        try
        {
            var hist = await client.GetHistoryAsync(vaultId, originalTimeline).ConfigureAwait(false);
            if (!string.IsNullOrWhiteSpace(hist.TimelineHead))
                tip = hist.TimelineHead;
        }
        catch
        {
            // keep OriginalTimelineHead
        }

        if (string.IsNullOrWhiteSpace(tip)) return null;

        try
        {
            // New id required after ADR-006: first submit already consumed the local id on concurrent_*.
            var retryId = mintNewRecordId ? RecordBuilder.MintLocalRecordId() : null;
            var retryPayload = WithPredecessorTimelineAndId(
                payload, tip!, originalTimeline, retryId);
            var second = await client.SubmitRecordAsync(vaultId, retryPayload).ConfigureAwait(false);
            if (second.Concurrent) return null;
            OooLog.Debug(
                $"OOO: journal flush rebased onto tip {tip} (kept {originalTimeline}, no concurrent branch).");
            return second;
        }
        catch
        {
            return null;
        }
    }

    private static JsonElement WithPredecessorTimelineAndId(
        JsonElement record,
        string predecessor,
        string timelineId,
        string? newRecordId = null)
    {
        using var doc = JsonDocument.Parse(record.GetRawText());
        using var ms = new MemoryStream();
        using (var writer = new Utf8JsonWriter(ms))
        {
            writer.WriteStartObject();
            foreach (var prop in doc.RootElement.EnumerateObject())
            {
                if (prop.NameEquals("predecessors"))
                {
                    writer.WritePropertyName("predecessors");
                    writer.WriteStartArray();
                    writer.WriteStringValue(predecessor);
                    writer.WriteEndArray();
                }
                else if (prop.NameEquals("timeline_id"))
                {
                    writer.WriteString("timeline_id", timelineId);
                }
                else if (prop.NameEquals("id") && !string.IsNullOrWhiteSpace(newRecordId))
                {
                    writer.WriteString("id", newRecordId!);
                }
                else
                {
                    prop.WriteTo(writer);
                }
            }
            writer.WriteEndObject();
        }

        return JsonDocument.Parse(ms.ToArray()).RootElement.Clone();
    }

    private static string StripTl(string? timelineId)
    {
        if (string.IsNullOrWhiteSpace(timelineId)) return "-";
        return timelineId!.StartsWith("tl_", StringComparison.Ordinal)
            ? timelineId.Substring(3)
            : timelineId;
    }

    private static void ApplyRemapToSession(
        DocumentSession session,
        string localId,
        string serverId,
        string serverHead,
        bool advanceTimelineHead = true)
    {
        if (advanceTimelineHead)
        {
            if (string.Equals(session.TimelineHead, localId, StringComparison.Ordinal))
                session.TimelineHead = serverHead;
            else if (!string.IsNullOrWhiteSpace(session.TimelineHead)
                     && session.TimelineHead!.StartsWith("rec_local_", StringComparison.Ordinal))
                session.TimelineHead = IdRemapStore.ResolveRecord(session.ProjectId!, session.TimelineHead);

            if (string.IsNullOrWhiteSpace(session.TimelineHead)
                || session.TimelineHead.StartsWith("rec_local_", StringComparison.Ordinal))
                session.TimelineHead = serverHead;
        }

        session.RemapCanvasRecord(localId, serverId);
        if (string.Equals(session.SyncedRecordId, localId, StringComparison.Ordinal))
            session.SyncedRecordId = serverId;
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
