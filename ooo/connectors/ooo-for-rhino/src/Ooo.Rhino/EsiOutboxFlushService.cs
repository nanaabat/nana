using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Flushes <see cref="EsiChronicleOutbox"/> when Esi is reachable.
/// Backoff: 2s / 5s / 10s / 30s. Tick on timer, Core recover, and Connect (dc).
/// </summary>
internal static class EsiOutboxFlushService
{
    private static readonly TimeSpan TickInterval = TimeSpan.FromSeconds(8);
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
        _timer = new Timer(_ => _ = FlushAsync(reason: "timer"), null, TickInterval, TickInterval);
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
            if (!EsiPlatformClient.IsConfigured) return;
            // Law 8: device lease alone is enough (no GoTrue required after Dood).
            if (!EsiPlatformClient.HasCadAuth) return;

            // Tip CAD durable outbox (separate from chronicle history JSON).
            try
            {
                var doc = RhinoDoc.ActiveDoc;
                if (doc is not null)
                    TipCadUploadService.FlushOutboxFireAndForget(DocumentSession.ForDocument(doc.RuntimeSerialNumber));
            }
            catch
            {
                /* ignore */
            }

            var pending = EsiChronicleOutbox.PeekReady(max: 40);
            if (pending.Count == 0) return;

            await EsiPlatformClient.TryRefreshAccessTokenAsync().ConfigureAwait(false);
            if (!EsiPlatformClient.HasCadAuth) return;

            var flushed = 0;
            var failures = 0;
            foreach (var item in pending)
            {
                try
                {
                    var esiProjectId = item.EsiProjectId;
                    if (string.IsNullOrWhiteSpace(esiProjectId))
                    {
                        esiProjectId = EsiPlatformClient.ResolveEsiProjectId(item.VaultId, null) ?? "";
                    }
                    if (string.IsNullOrWhiteSpace(esiProjectId))
                    {
                        // Same path Tip CAD uses: LinkVault under lease so new vaults leave the outbox.
                        var doc = RhinoDoc.ActiveDoc;
                        DocumentSession? session = doc is not null
                            ? DocumentSession.ForDocument(doc.RuntimeSerialNumber)
                            : null;
                        esiProjectId = await EsiVaultLinkEnsure
                            .EnsureEsiProjectIdAsync(
                                item.VaultId,
                                item.ProjectTitle,
                                session)
                            .ConfigureAwait(false) ?? "";
                    }
                    if (string.IsNullOrWhiteSpace(esiProjectId))
                    {
                        EsiChronicleOutbox.MarkAttempt(
                            item.VaultId,
                            item.Entry.RecordId,
                            EsiPlatformClient.LastLinkFailure ?? "vault not linked",
                            BackoffFor(item.Attempts));
                        failures++;
                        continue;
                    }

                    // Prefer remapped server record id when journal flush already remapped.
                    var entry = item.Entry;
                    var resolvedId = IdRemapStore.ResolveRecord(item.VaultId, entry.RecordId);
                    if (!string.Equals(resolvedId, entry.RecordId, StringComparison.Ordinal))
                        entry.RecordId = resolvedId;

                    await EsiPlatformClient.SyncChronicleHistoryAsync(
                            esiProjectId,
                            item.ProjectTitle,
                            new[] { entry },
                            item.BranchLabel)
                        .ConfigureAwait(false);

                    if (IsSealBackup(entry))
                    {
                        var sealName = SealNameFromLabel(entry.Label);
                        if (!string.IsNullOrWhiteSpace(sealName))
                        {
                            await EsiPlatformClient.SyncSealAsync(
                                    item.VaultId,
                                    resolvedId,
                                    entry.TimelineId ?? "tl_main",
                                    sealName,
                                    "manual",
                                    "named_tip",
                                    entry.SheetKey,
                                    sheetPath: null,
                                    entry.Actor,
                                    "esi_only",
                                    coreMarkerId: null)
                                .ConfigureAwait(false);
                        }
                    }

                    await EsiPlatformClient.SyncMomentAsync(
                            item.VaultId,
                            resolvedId,
                            entry.TimelineId ?? "tl_main",
                            entry.Label,
                            entry.Actor,
                            entry.Tool,
                            item.BranchLabel,
                            entry.HostTool,
                            entry.SheetKey)
                        .ConfigureAwait(false);

                    EsiChronicleOutbox.Remove(item.VaultId, item.Entry.RecordId);
                    if (!string.Equals(item.Entry.RecordId, resolvedId, StringComparison.Ordinal))
                        EsiChronicleOutbox.Remove(item.VaultId, resolvedId);
                    flushed++;
                }
                catch (Exception ex)
                {
                    failures++;
                    EsiChronicleOutbox.MarkAttempt(
                        item.VaultId,
                        item.Entry.RecordId,
                        ex.Message,
                        BackoffFor(item.Attempts));
                    OfflineGapGuards.HandleFlushAuthOrRevoke(item.VaultId, ex.Message);
                    EsiPlatformClient.EmitFireAndForget("offline.outbox_flush_failed", new Dictionary<string, object>
                    {
                        ["vault_id"] = item.VaultId,
                        ["record_id"] = item.Entry.RecordId,
                        ["error"] = Truncate(ex.Message, 120),
                        ["attempts"] = item.Attempts + 1,
                        ["reason"] = reason,
                    });
                }
            }

            if (flushed > 0)
            {
                EsiPlatformClient.EmitFireAndForget("offline.outbox_flushed", new Dictionary<string, object>
                {
                    ["count"] = flushed,
                    ["reason"] = reason,
                });
                // Quiet: outbox is backend sync. Keep tip CAD / viewport / Seal lines for users.
                RhinoApp.InvokeOnUiThread(new Action(() =>
                {
                    OooLog.Debug(
                        flushed == 1
                            ? $"OOO: Esi outbox flushed 1 change ({reason})"
                            : $"OOO: Esi outbox flushed {flushed} changes ({reason})");
                    HistoryPanelHost.RefreshAfterCaptureFlush();
                }));
            }

            if (failures > 0 || flushed > 0)
            {
                EsiPlatformClient.EmitFireAndForget("offline.queue_depth", new Dictionary<string, object>
                {
                    ["journal"] = CaptureJournal.PendingCount(),
                    ["outbox"] = EsiChronicleOutbox.PendingCount(),
                    ["total"] = CaptureJournal.PendingCount() + EsiChronicleOutbox.PendingCount(),
                });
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

    private static bool IsSealBackup(HistoryEntry entry)
    {
        if (string.Equals(entry.Tool, "OooSeal", StringComparison.OrdinalIgnoreCase))
            return true;
        var label = entry.Label ?? "";
        return label.StartsWith("[seal]", StringComparison.OrdinalIgnoreCase);
    }

    private static string SealNameFromLabel(string? label)
    {
        var raw = (label ?? "").Trim();
        if (raw.StartsWith("[seal]", StringComparison.OrdinalIgnoreCase))
            raw = raw.Substring("[seal]".Length).Trim();
        return raw;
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
