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

        return new Detail
        {
            JournalCount = journal.Count,
            OutboxCount = outbox.Count,
            OldestAge = oldest.HasValue ? DateTime.UtcNow - oldest.Value : null,
            OldestError = Truncate(oldestError, 80),
            OldestSource = oldestSource,
        };
    }

    /// <summary>Compact status for History chrome.</summary>
    public static string StatusLine(string? vaultId)
    {
        var d = ForVault(vaultId);
        if (!d.HasPending) return "";

        var parts = new List<string>(3);
        if (d.JournalCount > 0)
            parts.Add(d.JournalCount == 1 ? "1 local" : $"{d.JournalCount} local");
        if (d.OutboxCount > 0)
            parts.Add(d.OutboxCount == 1 ? "1 Esi waiting" : $"{d.OutboxCount} Esi waiting");

        var age = d.OldestAge.HasValue ? FormatAge(d.OldestAge.Value) : null;
        var line = string.Join(", ", parts);
        if (!string.IsNullOrEmpty(age))
            line += $"; oldest {age}";
        if (!string.IsNullOrWhiteSpace(d.OldestError))
            line += $"; last error: {d.OldestError}";
        return line;
    }

    public static bool IsLocalOnlyRecord(string? vaultId, string? recordId)
    {
        if (string.IsNullOrWhiteSpace(recordId)) return false;
        if (recordId!.StartsWith("rec_local_", StringComparison.Ordinal))
        {
            if (!string.IsNullOrWhiteSpace(vaultId)
                && IdRemapStore.HasRecordRemap(vaultId!, recordId))
                return false;
            if (!string.IsNullOrWhiteSpace(vaultId)
                && CaptureJournal.Contains(vaultId!, recordId))
                return true;
            return true;
        }
        if (!string.IsNullOrWhiteSpace(vaultId)
            && CaptureJournal.Contains(vaultId!, recordId))
            return true;
        return false;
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
