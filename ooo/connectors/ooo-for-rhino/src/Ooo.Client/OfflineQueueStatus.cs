using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace Ooo.Client;

/// <summary>Human + machine status for offline queues (journal + Esi outbox).</summary>
public static class OfflineQueueStatus
{
    public sealed class Detail
    {
        public int JournalCount { get; init; }
        public int OutboxCount { get; init; }
        public TimeSpan? OldestAge { get; init; }
        public string? OldestError { get; init; }
        public string? OldestSource { get; init; } // journal | outbox
        public bool WarnAgeExceeded { get; init; }
        public bool NeedsEchoSetup { get; init; }
        public int CorruptLinesSkipped { get; init; }
        public bool DiskFullRisk { get; init; }

        public int Total => JournalCount + OutboxCount;
        public bool HasPending => Total > 0;
    }

    public static Detail ForVault(string? vaultId)
    {
        var journal = string.IsNullOrWhiteSpace(vaultId)
            ? Array.Empty<CaptureJournal.Item>()
            : CaptureJournal.PeekOrdered(vaultId!, 200);
        var outbox = EsiChronicleOutbox.PeekAll(vaultId, 200);

        DateTime? oldest = null;
        string? oldestError = null;
        string? oldestSource = null;

        foreach (var item in journal)
        {
            if (!TryParseUtc(item.EnqueuedUtc, out var when)) continue;
            if (oldest is null || when < oldest)
            {
                oldest = when;
                oldestError = item.LastError;
                oldestSource = "journal";
            }
            if (string.IsNullOrWhiteSpace(oldestError) && !string.IsNullOrWhiteSpace(item.LastError))
            {
                oldestError = item.LastError;
                oldestSource = "journal";
            }
        }

        foreach (var item in outbox)
        {
            if (!TryParseUtc(item.EnqueuedUtc, out var when)) continue;
            if (oldest is null || when < oldest)
            {
                oldest = when;
                oldestError = item.LastError;
                oldestSource = "outbox";
            }
            if (string.IsNullOrWhiteSpace(oldestError) && !string.IsNullOrWhiteSpace(item.LastError))
            {
                oldestError = item.LastError;
                oldestSource = "outbox";
            }
        }

        var age = oldest.HasValue ? DateTime.UtcNow - oldest.Value : (TimeSpan?)null;
        var authStuck = LooksLikeAuthStuck(oldestError);

        return new Detail
        {
            JournalCount = journal.Count,
            OutboxCount = outbox.Count,
            OldestAge = age,
            OldestError = Truncate(oldestError, 80),
            OldestSource = oldestSource,
            WarnAgeExceeded = age.HasValue && age.Value >= CaptureJournal.WarnAge,
            NeedsEchoSetup = authStuck,
            CorruptLinesSkipped = CaptureJournal.CorruptLinesSkipped,
            DiskFullRisk = CaptureJournal.DiskFullSignals > 0,
        };
    }

    /// <summary>Compact status for History chrome.</summary>
    public static string StatusLine(string? vaultId)
    {
        var d = ForVault(vaultId);
        if (!d.HasPending && !d.NeedsEchoSetup && !d.DiskFullRisk && d.CorruptLinesSkipped == 0)
            return "";

        var parts = new List<string>(4);
        if (d.JournalCount > 0)
            parts.Add(d.JournalCount == 1 ? "1 local" : $"{d.JournalCount} local");
        if (d.OutboxCount > 0)
            parts.Add(d.OutboxCount == 1 ? "1 Esi waiting" : $"{d.OutboxCount} Esi waiting");

        var age = d.OldestAge.HasValue ? FormatAge(d.OldestAge.Value) : null;
        var line = parts.Count > 0 ? string.Join(", ", parts) : "Queue";
        if (!string.IsNullOrEmpty(age))
            line += $"; oldest {age}";
        if (d.WarnAgeExceeded)
            line += "; warn: queued over 7 days";
        if (d.NeedsEchoSetup)
            line += "; re-run Echo Setup from /echo";
        if (d.DiskFullRisk)
            line += "; disk write failed (check AppData free space)";
        if (d.CorruptLinesSkipped > 0)
            line += $"; {d.CorruptLinesSkipped} corrupt queue line(s) skipped";
        if (!string.IsNullOrWhiteSpace(d.OldestError) && !d.NeedsEchoSetup)
            line += $"; last error: {d.OldestError}";
        return line;
    }

    public static bool LooksLikeAuthStuck(string? error)
    {
        if (string.IsNullOrWhiteSpace(error)) return false;
        var e = error!;
        // Do not treat Core vault-grant 403 as Echo Setup / sign-in death.
        // Missing mist grant is fixed by LinkVault + remint (OooConnect / flush).
        if (LooksLikeMissingVaultGrant(e)) return false;
        return e.IndexOf("401", StringComparison.OrdinalIgnoreCase) >= 0
               || e.IndexOf("unauthorized", StringComparison.OrdinalIgnoreCase) >= 0
               || e.IndexOf("refresh", StringComparison.OrdinalIgnoreCase) >= 0
               || e.IndexOf("not signed in", StringComparison.OrdinalIgnoreCase) >= 0
               || e.IndexOf("Echo Setup", StringComparison.OrdinalIgnoreCase) >= 0
               || e.IndexOf("session expired", StringComparison.OrdinalIgnoreCase) >= 0;
    }

    /// <summary>
    /// Hosted Core v2 rejected a vault write because the bearer lacks that vault in mist grants.
    /// </summary>
    public static bool LooksLikeMissingVaultGrant(string? error)
    {
        if (string.IsNullOrWhiteSpace(error)) return false;
        var e = error!;
        var forbidden = e.IndexOf("403", StringComparison.OrdinalIgnoreCase) >= 0
                        || e.IndexOf("Forbidden", StringComparison.OrdinalIgnoreCase) >= 0;
        if (!forbidden) return false;
        return e.IndexOf("/records", StringComparison.OrdinalIgnoreCase) >= 0
               || e.IndexOf("v1/projects", StringComparison.OrdinalIgnoreCase) >= 0
               || e.IndexOf("mist", StringComparison.OrdinalIgnoreCase) >= 0
               || e.IndexOf("grant", StringComparison.OrdinalIgnoreCase) >= 0;
    }

    public static bool LooksLikeRevoked(string? error)
    {
        if (string.IsNullOrWhiteSpace(error)) return false;
        var e = error!;
        // Explicit revoke / invite loss. Do not treat every 403 as revoked:
        // missing vault grant on a stale Core v2 token is fixed by Link + remint (OooConnect).
        return e.IndexOf("revoked", StringComparison.OrdinalIgnoreCase) >= 0
               || e.IndexOf("invite", StringComparison.OrdinalIgnoreCase) >= 0
               || e.IndexOf("access denied", StringComparison.OrdinalIgnoreCase) >= 0;
    }

    /// <summary>
    /// True only while the record is still sitting in the capture journal (unflushed). A remapped
    /// <c>rec_local_*</c> already has a server id and is no longer local-only; an orphan
    /// <c>rec_local_*</c> with no journal entry (e.g. after a crash/clear) is unknown, not local-only.
    /// </summary>
    public static bool IsLocalOnlyRecord(string? vaultId, string? recordId)
    {
        if (string.IsNullOrWhiteSpace(recordId) || string.IsNullOrWhiteSpace(vaultId)) return false;
        if (IdRemapStore.HasRecordRemap(vaultId!, recordId!)) return false;
        return CaptureJournal.Contains(vaultId!, recordId!);
    }

    private static bool TryParseUtc(string? raw, out DateTime utc)
    {
        utc = default;
        if (string.IsNullOrWhiteSpace(raw)) return false;
        return DateTime.TryParse(
            raw,
            null,
            DateTimeStyles.RoundtripKind,
            out utc);
    }

    private static string FormatAge(TimeSpan age)
    {
        if (age.TotalDays >= 1) return $"{(int)age.TotalDays}d";
        if (age.TotalHours >= 1) return $"{(int)age.TotalHours}h";
        if (age.TotalMinutes >= 1) return $"{(int)age.TotalMinutes}m";
        return $"{Math.Max(1, (int)age.TotalSeconds)}s";
    }

    private static string? Truncate(string? s, int max)
    {
        if (string.IsNullOrWhiteSpace(s)) return null;
        s = s!.Trim().Replace('\n', ' ').Replace('\r', ' ');
        return s.Length <= max ? s : s.Substring(0, max - 1) + "…";
    }
}
