using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;
using Rhino.UI;

namespace Ooo.Rhino;

/// <summary>
/// Closes remaining offline gaps: pending blobs, fork UX, cloud paths, AppData recovery,
/// auth forever-queue, revoke mid-flush, second-instance lock, corrupt/disk alerts.
/// </summary>
internal static class OfflineGapGuards
{
    private static readonly object InstanceGate = new();
    private static FileStream? _instanceLock;
    private static string? _instanceLockPath;
    private static int _corruptAlerted;
    private static int _diskAlerted;
    private static int _cloudPathWarned;
    private static int _authStuckWarned;
    private static long _authStuckWarnedUtcTicks;
    private static long _orphanQueueWarnedUtcTicks;
    private static readonly System.Collections.Concurrent.ConcurrentDictionary<string, int> OrphanAuthFails =
        new(StringComparer.Ordinal);
    private static readonly System.Collections.Concurrent.ConcurrentDictionary<string, byte> OrphanFlushPaused =
        new(StringComparer.Ordinal);
    private const int OrphanPauseAfterFailures = 3;

    public static async Task<bool> EnsurePoolCompleteForLandAsync(
        OooHttpClient client,
        string vaultId,
        string atRecordId)
    {
        try
        {
            var record = await client.GetRecordAsync(vaultId, atRecordId).ConfigureAwait(false);
            var missing = new List<string>();
            CollectHashes(record, missing);
            foreach (var hash in missing.Distinct(StringComparer.Ordinal))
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

                if (LocalGeometryPool.TryGet(vaultId, hash, out var bytes) && bytes.Length > 0)
                {
                    try
                    {
                        await client.PoolPutAsync(vaultId, bytes).ConfigureAwait(false);
                        continue;
                    }
                    catch
                    {
                        // still missing on Core
                    }
                }
                return false;
            }
            return true;
        }
        catch
        {
            // If record cannot be fetched, Land's existing local-recovery path handles it.
            return true;
        }
    }

    public static void NotifyConcurrentFork(
        DocumentSession session,
        string autoForkTimeline,
        string? forkedFrom)
    {
        var msg =
            $"OOO: concurrent tip - your edit is safe on fork {StripTl(autoForkTimeline)}. "
            + "Main was not overwritten. Use History branch switch / Zip to reconcile.";
        // Mist / real multi-actor only reaches here now. Avoid modal during modeling.
        OooLog.Info(msg);
        session.StatusHint = msg;
        EsiPlatformClient.EmitFireAndForget("offline.concurrent_fork_ux", new Dictionary<string, object>
        {
            ["vault_id"] = session.ProjectId ?? "",
            ["auto_fork_timeline"] = autoForkTimeline,
            ["forked_from"] = forkedFrom ?? "",
        });
    }

    public static void WarnIfCloudSyncedPath(RhinoDoc? doc)
    {
        if (doc is null || string.IsNullOrWhiteSpace(doc.Path)) return;
        var path = doc.Path;
        if (!IsCloudSyncedPath(path)) return;
        if (System.Threading.Interlocked.Exchange(ref _cloudPathWarned, 1) == 1) return;

        var msg =
            "OOO: this .3dm looks cloud-synced (OneDrive/Dropbox/Google Drive). "
            + "File sync is not OOO memory sync - teammates will not get History from the cloud file alone. "
            + "Use OooConnect + Core/Esi sync.";
        RhinoApp.WriteLine(msg);
        EsiPlatformClient.EmitFireAndForget("offline.cloud_path_warn", new Dictionary<string, object>
        {
            ["path_hint"] = Path.GetFileName(path),
        });
    }

    public static bool IsCloudSyncedPath(string path)
    {
        if (string.IsNullOrWhiteSpace(path)) return false;
        var p = path.Replace('/', '\\');
        return p.IndexOf("\\OneDrive", StringComparison.OrdinalIgnoreCase) >= 0
               || p.IndexOf("\\Dropbox", StringComparison.OrdinalIgnoreCase) >= 0
               || p.IndexOf("\\Google Drive", StringComparison.OrdinalIgnoreCase) >= 0
               || p.IndexOf("\\iCloudDrive", StringComparison.OrdinalIgnoreCase) >= 0;
    }

    /// <summary>When AppData queues are empty but Core has history, pull is the recovery path.</summary>
    public static void OfferAppDataRecoveryHint(DocumentSession session, int coreRecordCount)
    {
        if (coreRecordCount <= 0) return;
        var local = OfflineQueueStatus.ForVault(session.ProjectId);
        if (local.HasPending) return;
        if (CaptureJournal.PendingCount() > 0) return;

        // Empty local queues after Core has records is normal once synced.
        // Flag only when remap store is also empty and this looks like a fresh Windows profile.
        var remapDir = IdRemapStore.RootDir;
        var freshProfile = !Directory.Exists(remapDir)
                           || !Directory.EnumerateFiles(remapDir).Any();
        if (!freshProfile) return;

        RhinoApp.WriteLine(
            "OOO: this Windows profile has no local OOO cache. "
            + "History comes from Core/Esi after OooConnect (expected on a new laptop/user).");
        EsiPlatformClient.EmitFireAndForget("offline.appdata_fresh_profile", new Dictionary<string, object>
        {
            ["vault_id"] = session.ProjectId ?? "",
            ["core_records"] = coreRecordCount,
        });
    }

    /// <summary>
    /// True when this vault's offline journal should be skipped after repeated
    /// auth-like failures while Esi remint still succeeds (orphan / unlinked vault).
    /// </summary>
    public static bool IsOrphanFlushPaused(string? vaultId)
    {
        if (string.IsNullOrWhiteSpace(vaultId)) return false;
        return OrphanFlushPaused.ContainsKey(vaultId!);
    }

    public static void ClearOrphanFlushPause(string? vaultId = null)
    {
        if (string.IsNullOrWhiteSpace(vaultId))
        {
            OrphanFlushPaused.Clear();
            OrphanAuthFails.Clear();
            return;
        }
        OrphanFlushPaused.TryRemove(vaultId!, out _);
        OrphanAuthFails.TryRemove(vaultId!, out _);
    }

    private static bool IsVaultConnected(string? vaultId)
    {
        if (string.IsNullOrWhiteSpace(vaultId)) return false;
        return DocumentSession.ConnectedSessions().Any(s =>
            string.Equals(s.ProjectId, vaultId, StringComparison.Ordinal));
    }

    /// <param name="remintSucceededThisCycle">
    /// True when <c>EnsureConnectAllowedAsync</c> already reminted a Core bearer this flush.
    /// Item-level 401/403 on non-connected vaults must not look like Echo Setup.
    /// </param>
    public static void HandleFlushAuthOrRevoke(
        string vaultId,
        string? error,
        bool remintSucceededThisCycle = false)
    {
        if (OfflineQueueStatus.LooksLikeRevoked(error))
        {
            DocumentSession.PauseAllAccess("access revoked");
            RhinoApp.WriteLine(
                "OOO: vault access revoked or forbidden. Capture paused. "
                + "Re-run Echo Setup / check invite, then OooConnect.");
            EsiPlatformClient.EmitFireAndForget("offline.access_revoked", new Dictionary<string, object>
            {
                ["vault_id"] = vaultId,
                ["error"] = Truncate(error, 120),
            });
            MistLiveKeepAlive.Stop();
            MistLiveSocket.Stop();
            return;
        }

        if (!OfflineQueueStatus.LooksLikeAuthStuck(error))
            return;

        var connected = IsVaultConnected(vaultId);
        // Remint OK + orphan vault: not "sign-in expired" — queue targets a vault Core rejects.
        if (remintSucceededThisCycle && !connected)
        {
            var fails = OrphanAuthFails.AddOrUpdate(vaultId, 1, (_, n) => n + 1);
            if (fails >= OrphanPauseAfterFailures)
            {
                if (OrphanFlushPaused.TryAdd(vaultId, 1))
                {
                    RhinoApp.WriteLine(
                        $"OOO: paused offline queue for {BranchService.ShortVaultId(vaultId)} "
                        + "(not the connected sheet; Core rejected sync). "
                        + "History Clear queue removes it, or OooVaults that vault to resume.");
                    EsiPlatformClient.EmitFireAndForget("offline.orphan_queue_paused", new Dictionary<string, object>
                    {
                        ["vault_id"] = vaultId,
                        ["error"] = Truncate(error, 120),
                        ["failures"] = fails,
                    });
                }
                return;
            }

            var nowTicks = DateTime.UtcNow.Ticks;
            var last = Interlocked.Read(ref _orphanQueueWarnedUtcTicks);
            if (last == 0 || new TimeSpan(nowTicks - last) >= TimeSpan.FromSeconds(45))
            {
                Interlocked.Exchange(ref _orphanQueueWarnedUtcTicks, nowTicks);
                RhinoApp.WriteLine(
                    $"OOO: cannot sync queued vault {BranchService.ShortVaultId(vaultId)} "
                    + "(session is OK; this queue is not the connected sheet). "
                    + "Clear queue or OooVaults that vault.");
            }
            EsiPlatformClient.EmitFireAndForget("offline.orphan_queue_reject", new Dictionary<string, object>
            {
                ["vault_id"] = vaultId,
                ["error"] = Truncate(error, 120),
                ["failures"] = fails,
            });
            return;
        }

        // Debounce: timer flush used to spam the command line every few seconds.
        var stuckNow = DateTime.UtcNow.Ticks;
        var stuckLast = Interlocked.Read(ref _authStuckWarnedUtcTicks);
        if (stuckLast == 0 || new TimeSpan(stuckNow - stuckLast) >= TimeSpan.FromSeconds(45))
        {
            Interlocked.Exchange(ref _authStuckWarnedUtcTicks, stuckNow);
            Interlocked.Exchange(ref _authStuckWarned, 1);
            RhinoApp.WriteLine(
                "OOO: queue cannot flush - auth expired. Run OooConnect (or Retry sync), "
                + "or re-run Echo Setup from Esi -> /echo if that fails.");
        }
        EsiPlatformClient.EmitFireAndForget("offline.auth_stuck", new Dictionary<string, object>
        {
            ["vault_id"] = vaultId,
            ["error"] = Truncate(error, 120),
            ["remint_ok"] = remintSucceededThisCycle,
            ["connected"] = connected,
        });
    }

    public static void ClearDeadQueues(string? vaultId)
    {
        if (!string.IsNullOrWhiteSpace(vaultId))
        {
            CaptureJournal.ClearVault(vaultId!);
            EsiChronicleOutbox.ClearVault(vaultId!);
            ClearOrphanFlushPause(vaultId);
        }
        else
        {
            CaptureJournal.ClearAll();
            EsiChronicleOutbox.ClearAll();
            ClearOrphanFlushPause();
        }
        EsiPlatformClient.EmitFireAndForget("offline.queue_cleared", new Dictionary<string, object>
        {
            ["vault_id"] = vaultId ?? "*",
        });
        RhinoApp.WriteLine("OOO: cleared local capture journal + Esi outbox for this vault.");
    }

    public static void AlertCorruptOrDiskIfNeeded()
    {
        if (CaptureJournal.CorruptLinesSkipped > 0
            && System.Threading.Interlocked.Exchange(ref _corruptAlerted, 1) == 0)
        {
            RhinoApp.WriteLine(
                $"OOO: skipped {CaptureJournal.CorruptLinesSkipped} corrupt queue line(s)"
                + (string.IsNullOrEmpty(CaptureJournal.LastCorruptPath)
                    ? "."
                    : $" in {CaptureJournal.LastCorruptPath}."));
            EsiPlatformClient.EmitFireAndForget("offline.corrupt_jsonl", new Dictionary<string, object>
            {
                ["count"] = CaptureJournal.CorruptLinesSkipped,
            });
        }

        if (CaptureJournal.DiskFullSignals > 0
            && System.Threading.Interlocked.Exchange(ref _diskAlerted, 1) == 0)
        {
            RhinoApp.WriteLine(
                "OOO: could not write offline queue (disk full or AppData cleaned?). "
                + "Free space under %LOCALAPPDATA%\\Ooo or recover History from Core via OooConnect.");
            EsiPlatformClient.EmitFireAndForget("offline.disk_full", new Dictionary<string, object>
            {
                ["error"] = Truncate(CaptureJournal.LastDiskError, 120),
            });
        }
    }

    /// <summary>MEMORY #2: one connected OOO session per vault file path on this machine.</summary>
    public static bool TryAcquireInstanceLock(string vaultId, string? docPath)
    {
        ReleaseInstanceLock();
        try
        {
            var key = Sanitize((vaultId ?? "") + "|" + (docPath ?? "unsaved"));
            var dir = Path.Combine(OooLocalStore.Root, "instance-locks");
            Directory.CreateDirectory(dir);
            var path = Path.Combine(dir, key + ".lock");
            var fs = new FileStream(path, FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None);
            lock (InstanceGate)
            {
                _instanceLock = fs;
                _instanceLockPath = path;
            }
            return true;
        }
        catch (IOException)
        {
            RhinoApp.WriteLine(
                "OOO: another Rhino instance already has this vault file connected on this machine. "
                + "Close the other session or disconnect there first (MEMORY #2).");
            EsiPlatformClient.EmitFireAndForget("offline.second_instance_blocked", new Dictionary<string, object>
            {
                ["vault_id"] = vaultId ?? "",
            });
            return false;
        }
        catch
        {
            return true; // don't block connect on unexpected lock failures
        }
    }

    public static void ReleaseInstanceLock()
    {
        FileStream? fs;
        string? path;
        lock (InstanceGate)
        {
            fs = _instanceLock;
            path = _instanceLockPath;
            _instanceLock = null;
            _instanceLockPath = null;
        }
        try { fs?.Dispose(); } catch { /* ignore */ }
        try
        {
            if (!string.IsNullOrEmpty(path) && File.Exists(path))
                File.Delete(path!);
        }
        catch { /* ignore */ }
    }

    /// <summary>
    /// Live F3: if live session is open but mutator was offline (journal pending),
    /// flush first then resync ops; if live closed, keep durable head and offer rejoin.
    /// </summary>
    public static void OnLiveMutatorReturn(OooHttpClient client, DocumentSession session)
    {
        if (string.IsNullOrEmpty(session.ProjectId)) return;
        var pending = CaptureJournal.PendingCount(session.ProjectId);
        if (pending > 0)
        {
            RhinoApp.WriteLine(
                $"OOO Mist: flushing {pending} offline record(s) before live resync.");
            CaptureJournalFlushService.RequestFlush("live_mutator_return");
        }

        if (string.IsNullOrEmpty(session.MistLiveSessionId))
        {
            RhinoApp.WriteLine(
                "OOO Mist: live session closed while offline - durable History kept; rejoin when ready.");
            return;
        }

        _ = MistCollabService.ResyncOpsFromSeqAsync(client, session);
    }

    private static void CollectHashes(System.Text.Json.JsonElement el, List<string> into)
    {
        switch (el.ValueKind)
        {
            case System.Text.Json.JsonValueKind.Object:
                foreach (var prop in el.EnumerateObject())
                {
                    if (string.Equals(prop.Name, "content_hash", StringComparison.Ordinal)
                        && prop.Value.ValueKind == System.Text.Json.JsonValueKind.String)
                    {
                        var h = prop.Value.GetString();
                        if (!string.IsNullOrWhiteSpace(h)) into.Add(h!);
                    }
                    else CollectHashes(prop.Value, into);
                }
                break;
            case System.Text.Json.JsonValueKind.Array:
                foreach (var child in el.EnumerateArray())
                    CollectHashes(child, into);
                break;
        }
    }

    private static string StripTl(string timeline) =>
        timeline.StartsWith("tl_", StringComparison.Ordinal) ? timeline.Substring(3) : timeline;

    private static string Sanitize(string s)
    {
        var invalid = Path.GetInvalidFileNameChars();
        var chars = s.Select(c => invalid.Contains(c) ? '_' : c).ToArray();
        var r = new string(chars);
        return r.Length > 120 ? r.Substring(0, 120) : r;
    }

    private static string Truncate(string? s, int max)
    {
        if (string.IsNullOrEmpty(s)) return "";
        return s!.Length <= max ? s : s.Substring(0, max);
    }
}
