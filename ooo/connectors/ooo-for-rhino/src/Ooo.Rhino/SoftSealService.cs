using System;
using System.Collections.Generic;
using System.IO;
using System.Threading.Tasks;
using Ooo.Client;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Echo Seal write path: local SealStore + Esi ooo_echo_seals + Core marker pin.
/// Soft-auto never pops a modal mid-model; status line + History refresh only.
/// Law 3.6: sealed tip remains a Landable moment (same pull-configuration path as History).
/// </summary>
internal static class SoftSealService
{
    internal enum SealKind
    {
        Manual,
        Crash,
        Nudge,
        Session,
        Review,
    }

    internal enum SealPromise
    {
        NamedTip,
        LastSyncedTip,
        ViewportUnknown,
    }

    /// <summary>
    /// Why the last <see cref="TrySeal"/> returned false when it was a policy refusal
    /// (already sealed under another name). Null when the failure was empty name / not connected.
    /// </summary>
    internal static string? LastRefusal { get; private set; }

    /// <summary>
    /// Hard rule: a Seal names a new tip. It never silently renames an existing Seal.
    /// SealStore is keyed by record id, so sealing an already-sealed tip under a new name used to
    /// overwrite the earlier Seal ("third Seal renamed the second"). Rename is explicit only.
    /// </summary>
    internal const string NoSilentRenameRule =
        "Seal never renames an existing Seal. Same tip already sealed: refuse and ask for one new "
        + "moment, or use Rename Seal. Only TryRename may replace a Seal name.";

    internal static string AlreadySealedMessage(string existingName, bool accessPaused) =>
        accessPaused
            ? $"Tip already sealed as \"{existingName}\". Model once (local capture still runs), then Seal again. Rename Seal changes the name. Retry sync when Core is back."
            : $"Tip already sealed as \"{existingName}\". Keep modeling, then Seal again. Use Rename Seal to change the name.";

    /// <summary>
    /// Seal a named tip. Returns false if skipped (empty name, already sealed when
    /// <paramref name="skipIfAlreadySealed"/>, already sealed under another name unless
    /// <paramref name="allowRename"/>, or Land off).
    /// </summary>
    internal static bool TrySeal(
        DocumentSession session,
        string recordId,
        string name,
        bool skipIfAlreadySealed = false,
        bool quiet = false,
        SealKind kind = SealKind.Manual,
        SealPromise? promise = null,
        RhinoDoc? doc = null,
        bool allowRename = false)
    {
        LastRefusal = null;
        // Echo Land or Solo ORWD (Accept → Seal moments without Echo Capture).
        if (!OooRhinoFeature.LandEnabled && !OooRhinoFeature.ForwardEnabled) return false;
        if (string.IsNullOrWhiteSpace(session.ProjectId)) return false;
        if (string.IsNullOrWhiteSpace(recordId)) return false;

        if (SealStore.TryGet(session.ProjectId!, recordId, out var alreadySealed))
        {
            if (skipIfAlreadySealed) return false;

            // Same tip, different name, not an explicit rename: refuse instead of overwriting.
            var wanted = SealStore.SanitizeName(name);
            if (!allowRename
                && wanted is not null
                && !string.Equals(alreadySealed.Name, wanted, StringComparison.Ordinal))
            {
                LastRefusal = AlreadySealedMessage(alreadySealed.Name, session.AccessPaused);
                OooLog.Debug(
                    $"OOO: Seal refused @ {recordId} (already \"{alreadySealed.Name}\", asked \"{wanted}\")");
                return false;
            }
        }

        // One exit door: Seal never Lands, but must leave Echo stage synchronously.
        // Flags-only resume left parked Working + visible past cache after scrub→Seal.
        if (doc is not null)
            EchoHistory.Clear(doc, session);

        string? sheetPath = doc?.Path ?? session.ConnectedDocumentPath ?? session.EchoSheetPath;
        var sheetId = EchoSheetScope.ResolveSheetId(doc, session);

        var entry = SealStore.Upsert(
            session.ProjectId!,
            session.TimelineId,
            recordId,
            name,
            sheetId: sheetId,
            sheetPath: sheetPath);
        if (entry is null) return false;

        SheetMomentStore.Remember(session.ProjectId!, recordId, sheetId);

        var resolvedPromise = promise ?? (kind == SealKind.Crash
            ? SealPromise.LastSyncedTip
            : SealPromise.NamedTip);

        // Crash / soft-auto: if tip is ahead of last saved sync, promise is weaker.
        if (kind == SealKind.Crash
            && !string.IsNullOrWhiteSpace(session.SyncedRecordId)
            && !string.Equals(session.SyncedRecordId, recordId, StringComparison.Ordinal))
        {
            resolvedPromise = SealPromise.ViewportUnknown;
        }

        string? coreMarkerId = null;
        var pinStatus = "esi_only";
        try
        {
            var plugin = OooRhinoPlugin.Instance;
            if (plugin.Client is not null)
            {
                var marker = plugin.Client.CreateMarkerAsync(
                        session.ProjectId!,
                        recordId,
                        entry.Name,
                        session.TimelineId,
                        description: $"echo_seal:{KindWire(kind)}")
                    .GetAwaiter().GetResult();
                if (marker is not null && !string.IsNullOrWhiteSpace(marker.Id))
                {
                    coreMarkerId = marker.Id;
                    pinStatus = "core_pinned";
                }
            }
        }
        catch
        {
            pinStatus = "failed";
        }

        // Link under lease BEFORE Seal/moment mirror (APIs require ooo_vault_links).
        // Must not race: SyncSeal used to fire before Ensure and 403 vault_not_linked.
        var sealVaultId = session.ProjectId!;
        var sealName = entry.Name;
        var sealTimeline = session.TimelineId;
        var sealActor = session.Actor;
        _ = Task.Run(async () =>
        {
            try
            {
                EsiPlatformClient.LastSealSyncFailure = null;
                await EsiVaultLinkEnsure
                    .EnsureEsiProjectIdAsync(sealVaultId, sealName, session)
                    .ConfigureAwait(false);
                await EsiPlatformClient.SyncSealAsync(
                        sealVaultId,
                        recordId,
                        sealTimeline,
                        sealName,
                        KindWire(kind),
                        PromiseWire(resolvedPromise),
                        sheetId,
                        sheetPath,
                        sealActor,
                        pinStatus,
                        coreMarkerId)
                    .ConfigureAwait(false);
                await EsiPlatformClient.SyncMomentAsync(
                        sealVaultId,
                        recordId,
                        sealTimeline,
                        $"[seal] {sealName}",
                        sealActor,
                        "OooSeal",
                        BranchService.DisplayLabel(sealVaultId, sealTimeline),
                        CadHostTool.Rhino,
                        sheetId)
                    .ConfigureAwait(false);
                EsiOutboxFlushService.RequestFlush("after-seal-sync");
                // Journal-first never POSTed leading moments. Push local History so
                // Esi Open Seal is the span (Rectangle → … → tip), not the tip alone.
                try
                {
                    var client = OooRhinoPlugin.Instance.Client;
                    if (client is not null)
                    {
                        var hist = RecoverHistory.LoadMerged(client, sealVaultId, sealTimeline);
                        EsiLocalChronicleBackfill.PushAfterConnectFireAndForget(session, hist.Entries);
                    }
                }
                catch
                {
                    /* Connect-time backfill still runs */
                }
            }
            catch (Exception ex)
            {
                EsiPlatformClient.LastSealSyncFailure = ex.Message;
                EsiChronicleOutbox.Enqueue(
                    sealVaultId,
                    "",
                    sealName,
                    BranchService.DisplayLabel(sealVaultId, sealTimeline),
                    new HistoryEntry
                    {
                        RecordId = recordId,
                        TimelineId = sealTimeline,
                        Timestamp = DateTime.UtcNow.ToString("o"),
                        Label = $"[seal] {sealName}",
                        Actor = string.IsNullOrWhiteSpace(sealActor) ? "Owner" : sealActor,
                        Tool = "OooSeal",
                        HostTool = CadHostTool.Rhino,
                        SheetKey = sheetId,
                    },
                    ex.Message);
            }
        });

        // Surface Seal→Esi failures after a short delay (must not block Seal).
        if (!quiet && kind == SealKind.Manual)
        {
            _ = Task.Run(async () =>
            {
                try
                {
                    await Task.Delay(2500).ConfigureAwait(false);
                    var fail = EsiPlatformClient.LastSealSyncFailure;
                    if (string.IsNullOrWhiteSpace(fail)) return;
                    RhinoApp.InvokeOnUiThread(new Action(() =>
                        OooLog.Info(
                            $"Doud: Seal stayed local - Esi did not get it ({fail}). "
                            + "Confirm host is tryesi in Options, Connect again, then Seal.")));
                }
                catch
                {
                    // ignore
                }
            });
        }

        // Seal = Chronicle package: tip CAD file + viewport still → one "Chronicle ready" line.
        SealChroniclePackage.Arm(recordId, entry.Name, session.ProjectId);

        // HARD LOCK: Seal never Lands / rebuilds canvas (stage already Cleared above).
        // Capture ground truth on Idle only. LandWarm / SealWarm prefetch for snappy Land/scrub.
        if (doc is not null && OooRhinoPlugin.Instance.Client is not null)
        {
            PostRecordWorkService.ScheduleAfterQueuedCapture(
                doc, session, OooRhinoPlugin.Instance.Client, recordId);
            LandWarmService.ScheduleAfterSeal(
                doc, session, OooRhinoPlugin.Instance.Client, recordId);
            // A: start Idle-sliced hidden cache build so scrub is ~0s before first click.
            SealWarmQueue.Enqueue(doc, session, recordId, SealWarmQueue.Priority.AfterSeal);
            // Seal chapter card: studio still on Idle (clone only). Never Land. Witness stays on moments.
            ViewportIdleService.ScheduleAfterFlush(
                doc.RuntimeSerialNumber,
                session.ProjectId!,
                recordId,
                entry.Name,
                ViewportIdleService.ViewportStillKind.Studio);
        }
        else
        {
            SealChroniclePackage.ReportStillFailed("no open document for viewport still", recordId);
        }

        // Background tip mirror for Chronicle Download (disk read, or Idle temp export if Untitled).
        TipCadUploadService.UploadTipCadFireAndForget(
            session,
            doc,
            recordId,
            entry.Name,
            preferSavedSheetPath: sheetPath ?? doc?.Path ?? session.ConnectedDocumentPath);

        EsiPlatformClient.EmitFireAndForget("echo.seal", new Dictionary<string, object>
        {
            ["record_id"] = recordId,
            ["name"] = entry.Name,
            ["kind"] = KindWire(kind),
            ["promise"] = PromiseWire(resolvedPromise),
            ["pin_status"] = pinStatus,
            ["auto"] = kind == SealKind.Crash || kind == SealKind.Nudge || kind == SealKind.Session,
        });

        // LAW: backend Seal / tip / still work stays off the command line.
        // Manual Seal surfaces as one "Chronicle ready" line via SealChroniclePackage.
        if (!quiet && kind == SealKind.Manual)
            OooLog.Debug($"OOO: sealed \"{entry.Name}\" @ {recordId} (pin {pinStatus})");
        else
            OooLog.Debug($"OOO: soft-sealed \"{entry.Name}\" ({KindWire(kind)})");

        // Show on Seals tab immediately (no manual Refresh).
        HistoryPanelHost.NotifySealCreated(recordId, entry.Name);
        return true;
    }

    /// <summary>Rename an existing Seal tip (local + Esi mirror). Same Land identity.</summary>
    internal static bool TryRename(
        DocumentSession session,
        string recordId,
        string newName,
        RhinoDoc? doc = null)
    {
        if (string.IsNullOrWhiteSpace(session.ProjectId)) return false;
        if (string.IsNullOrWhiteSpace(recordId)) return false;
        if (!SealStore.TryGet(session.ProjectId!, recordId, out var existing))
            return false;

        var clean = SealStore.SanitizeName(newName);
        if (clean is null) return false;
        if (string.Equals(existing.Name, clean, StringComparison.Ordinal))
            return true;

        return TrySeal(
            session,
            recordId,
            clean,
            skipIfAlreadySealed: false,
            quiet: false,
            kind: SealKind.Manual,
            promise: SealPromise.NamedTip,
            doc: doc,
            allowRename: true);
    }

    /// <summary>Pure policy check for OooSelfTest: the rule text and the refusal copy exist.</summary>
    internal static bool SelfTestNoSilentRenamePolicy()
    {
        if (NoSilentRenameRule.IndexOf("never renames", StringComparison.OrdinalIgnoreCase) < 0)
            return false;
        if (NoSilentRenameRule.IndexOf("Only TryRename", StringComparison.OrdinalIgnoreCase) < 0)
            return false;
        var msg = AlreadySealedMessage("Second", accessPaused: false);
        return msg.IndexOf("\"Second\"", StringComparison.Ordinal) >= 0
               && msg.IndexOf("Rename Seal", StringComparison.Ordinal) >= 0;
    }

    /// <summary>
    /// After reconnect: if the previous journal row was unclean and the tip was not
    /// already auto-sealed, soft-seal that tip once as kind=crash.
    /// </summary>
    internal static void TryAutoSealUncleanTip(
        DocumentSession session,
        SessionJournal.Entry? priorJournal,
        RhinoDoc? doc = null)
    {
        if (priorJournal is null) return;
        if (priorJournal.ClosedCleanly) return;
        if (string.IsNullOrWhiteSpace(session.ProjectId)) return;
        if (!string.Equals(priorJournal.ProjectId, session.ProjectId, StringComparison.Ordinal))
            return;

        var tip = !string.IsNullOrWhiteSpace(session.TimelineHead)
            ? session.TimelineHead
            : priorJournal.TimelineHead;
        if (string.IsNullOrWhiteSpace(tip)) return;

        if (!string.IsNullOrWhiteSpace(priorJournal.AutoSealedRecordId)
            && string.Equals(priorJournal.AutoSealedRecordId, tip, StringComparison.Ordinal))
            return;

        if (SealStore.TryGet(session.ProjectId!, tip!, out _))
        {
            SessionJournal.MarkAutoSealed(session.ProjectId!, tip!);
            return;
        }

        var stamp = DateTime.UtcNow.ToString("yyyy-MM-dd HH:mm");
        // Not AutoSeal (Law 4.9). Crash soft-seal is a quiet recover pin, never the timer.
        var ok = TrySeal(
            session,
            tip!,
            $"Recovered · {stamp}",
            skipIfAlreadySealed: true,
            quiet: true,
            kind: SealKind.Crash,
            promise: SealPromise.LastSyncedTip,
            doc: doc);
        if (ok)
            SessionJournal.MarkAutoSealed(session.ProjectId!, tip!);
    }

    /// <summary>Quiet nudge Seal before Knife when tip is not already sealed (skippable by already sealed).</summary>
    internal static void TryNudgeBeforeKnife(DocumentSession session, string cutRecordId, RhinoDoc? doc)
    {
        if (string.IsNullOrWhiteSpace(cutRecordId)) return;
        if (SealStore.TryGet(session.ProjectId ?? "", cutRecordId, out _)) return;
        var stamp = DateTime.UtcNow.ToString("HH:mm");
        TrySeal(
            session,
            cutRecordId,
            $"Nudge · before Knife {stamp}",
            skipIfAlreadySealed: true,
            quiet: true,
            kind: SealKind.Nudge,
            doc: doc);
    }

    private static string KindWire(SealKind kind) => kind switch
    {
        SealKind.Crash => "crash",
        SealKind.Nudge => "nudge",
        SealKind.Session => "session",
        SealKind.Review => "review",
        _ => "manual",
    };

    private static string PromiseWire(SealPromise p) => p switch
    {
        SealPromise.LastSyncedTip => "last_synced_tip",
        SealPromise.ViewportUnknown => "viewport_unknown",
        _ => "named_tip",
    };
}
