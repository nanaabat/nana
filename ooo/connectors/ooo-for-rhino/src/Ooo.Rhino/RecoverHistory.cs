using System;
using System.Collections.Generic;
using System.Linq;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>
/// Merge Core history with Esi moments + local ground truth so Recover/History still work
/// after hosted Core wipes (empty genesis only on Render).
/// </summary>
internal static class RecoverHistory
{
    internal static HistoryResponse LoadMerged(
        OooHttpClient client,
        string projectId,
        string timelineId)
    {
        HistoryResponse core;
        try
        {
            core = BranchHistory.LoadForDisplay(client, projectId, timelineId);
        }
        catch
        {
            core = new HistoryResponse { Entries = Array.Empty<HistoryEntry>() };
        }

        var byId = new Dictionary<string, HistoryEntry>(StringComparer.Ordinal);
        foreach (var e in core.Entries)
        {
            if (!string.IsNullOrWhiteSpace(e.RecordId))
                byId[e.RecordId] = e;
        }

        // Esi moments — durable labels even when Core only has genesis.
        try
        {
            var moments = EsiPlatformClient.FetchMomentsAsync(projectId, timelineId)
                .GetAwaiter().GetResult();
            foreach (var m in moments)
            {
                if (string.IsNullOrWhiteSpace(m.RecordId)) continue;
                if (byId.TryGetValue(m.RecordId, out var existing))
                {
                    if (string.IsNullOrWhiteSpace(existing.Label) && !string.IsNullOrWhiteSpace(m.Label))
                        existing.Label = m.Label;
                    if (string.IsNullOrWhiteSpace(existing.Actor) && !string.IsNullOrWhiteSpace(m.Actor))
                        existing.Actor = m.Actor!;
                    if (string.IsNullOrWhiteSpace(existing.Tool) && !string.IsNullOrWhiteSpace(m.Command))
                        existing.Tool = m.Command!;
                    if (string.IsNullOrWhiteSpace(existing.Timestamp) && !string.IsNullOrWhiteSpace(m.RecordedAt))
                        existing.Timestamp = m.RecordedAt!;
                }
                else
                {
                    byId[m.RecordId] = new HistoryEntry
                    {
                        RecordId = m.RecordId,
                        TimelineId = string.IsNullOrWhiteSpace(m.TimelineId) ? timelineId : m.TimelineId,
                        Timestamp = m.RecordedAt ?? SelfLearnService.TimestampFromRecordId(m.RecordId),
                        Label = m.Label ?? m.Command ?? "Recovered moment",
                        Actor = m.Actor ?? System.Environment.UserName,
                        Tool = m.Command ?? "rhino",
                    };
                }
            }
        }
        catch
        {
            // Esi optional for recovery
        }

        // Local ground truth — geometry-bearing moments Core may have forgotten.
        foreach (var local in SelfLearnService.HistoryFromLocal(projectId, timelineId))
        {
            if (byId.ContainsKey(local.RecordId)) continue;
            // Skip local-only rows that have already been remapped into a row we already have
            // (journal flush aliased this local id onto a server id already in the merged set).
            var resolved = IdRemapStore.ResolveRecord(projectId, local.RecordId);
            if (!string.Equals(resolved, local.RecordId, StringComparison.Ordinal)
                && byId.ContainsKey(resolved))
                continue;
            byId[local.RecordId] = local;
        }

        // Prefer Esi/local labels over bare "Project genesis" when we have richer rows.
        var ordered = byId.Values
            .OrderBy(e => e.Timestamp, StringComparer.Ordinal)
            .ThenBy(e => e.RecordId, StringComparer.Ordinal)
            .ToArray();

        var head = PickHead(
            core,
            ordered,
            () => SelfLearnService.BestRecoverableHead(projectId),
            () => SelfLearnService.BestLocalHead(projectId));

        return new HistoryResponse
        {
            Entries = ordered,
            TimelineHead = head,
        };
    }

    /// <summary>
    /// Core's tip wins whenever Core still has real history. The local "most alive objects"
    /// snapshot is a wipe-recovery guess, not the tip: after Landing an older, smaller Seal and
    /// modeling on, it kept pointing at the bigger sealed record and Seal refused the new work.
    /// </summary>
    internal static string? PickHead(
        HistoryResponse core,
        HistoryEntry[] ordered,
        Func<string?> bestRecoverable,
        Func<string?> bestLocal)
    {
        var coreEntries = core.Entries ?? Array.Empty<HistoryEntry>();
        var coreHasHistory = !string.IsNullOrWhiteSpace(core.TimelineHead)
            && coreEntries.Any(e => string.Equals(e.RecordId, core.TimelineHead, StringComparison.Ordinal))
            && !(coreEntries.Length == 1 && IsEmptyGenesisOnly(coreEntries[0], coreEntries));
        if (coreHasHistory)
            return core.TimelineHead;

        return bestRecoverable()
               ?? bestLocal()
               ?? ordered.LastOrDefault(e => !IsEmptyGenesisOnly(e, ordered))?.RecordId
               ?? core.TimelineHead
               ?? ordered.LastOrDefault()?.RecordId;
    }

    /// <summary>OooSelfTest: healthy Core tip beats a bigger local snapshot; wiped Core still recovers.</summary>
    internal static bool SelfTestHeadPrefersCoreTip()
    {
        var healthy = new HistoryResponse
        {
            TimelineHead = "rec_mirror",
            Entries = new[]
            {
                new HistoryEntry { RecordId = "rec_genesis", Label = "Project genesis" },
                new HistoryEntry { RecordId = "rec_boxstairs", Label = "Extrude" },
                new HistoryEntry { RecordId = "rec_mirror", Label = "Mirror" },
            },
        };
        var tipOk = PickHead(healthy, healthy.Entries, () => "rec_boxstairs", () => "rec_boxstairs")
                    == "rec_mirror";

        var wiped = new HistoryResponse
        {
            TimelineHead = "rec_genesis",
            Entries = new[] { new HistoryEntry { RecordId = "rec_genesis", Label = "Project genesis" } },
        };
        var recoverOk = PickHead(wiped, wiped.Entries, () => "rec_boxstairs", () => null)
                        == "rec_boxstairs";

        return tipOk && recoverOk;
    }

    /// <summary>
    /// Prefer a local ground-truth head with recoverable pool bytes over label-only Esi rows.
    /// </summary>
    internal static string ResolveRecoverLandTarget(
        OooHttpClient client,
        DocumentSession session,
        string projectId,
        bool requireLocalPool = true)
    {
        var recoverable = SelfLearnService.BestRecoverableHead(projectId);
        if (!string.IsNullOrEmpty(recoverable))
            return recoverable!;

        if (requireLocalPool)
            return "";

        var localBest = SelfLearnService.BestLocalHead(projectId);
        if (!string.IsNullOrEmpty(localBest))
            return localBest!;

        var merged = LoadMerged(client, projectId, session.TimelineId);
        if (!string.IsNullOrEmpty(merged.TimelineHead))
            return merged.TimelineHead!;

        return session.TimelineHead ?? "";
    }

    private static bool IsEmptyGenesisOnly(HistoryEntry e, HistoryEntry[] all)
    {
        if (all.Length != 1) return false;
        return string.Equals(e.Label, "Project genesis", StringComparison.OrdinalIgnoreCase);
    }
}
