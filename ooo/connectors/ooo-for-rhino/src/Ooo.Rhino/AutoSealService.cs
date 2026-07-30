using System;
using System.IO;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading;
using Rhino;

namespace Ooo.Rhino;

/// <summary>
/// Timed Echo Seal: after a human-chosen interval, quietly seal the tip with a
/// generated name. Start / stop / change interval without stopping capture.
/// Uses <see cref="SoftSealService.SealKind.Session"/>.
/// </summary>
internal static class AutoSealService
{
    private const string FileName = "auto-seal.json";
    private static readonly object Gate = new();
    private static Timer? _timer;
    private static int _tickBusy;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    internal sealed class Settings
    {
        [JsonPropertyName("enabled")] public bool Enabled { get; set; }
        /// <summary>Law 4.9: true only after explicit human On (legacy files lack this → forced off).</summary>
        [JsonPropertyName("human_opt_in")] public bool HumanOptIn { get; set; }
        /// <summary>Minutes between auto-seals (1..10080 = 7 days).</summary>
        [JsonPropertyName("interval_minutes")] public int IntervalMinutes { get; set; } = 30;
        /// <summary>Name prefix, e.g. Auto → "Auto · 2026-07-21 15:30".</summary>
        [JsonPropertyName("name_prefix")] public string NamePrefix { get; set; } = "Auto";
        [JsonPropertyName("seq")] public int Seq { get; set; }
        [JsonPropertyName("last_seal_utc")] public string? LastSealUtc { get; set; }
        [JsonPropertyName("last_record_id")] public string? LastRecordId { get; set; }
    }

    internal static Settings GetSettings()
    {
        lock (Gate)
            return Clone(LoadUnlocked());
    }

    internal static bool IsEnabled
    {
        get
        {
            lock (Gate)
            {
                var s = LoadUnlocked();
                return s.Enabled && s.HumanOptIn;
            }
        }
    }

    internal static string StatusLine()
    {
        var s = GetSettings();
        if (!s.Enabled || !s.HumanOptIn)
            return "AutoSeal: off";
        var unit = FormatInterval(s.IntervalMinutes);
        return $"AutoSeal: every {unit} · names \"{NextNamePreview(s)}\"";
    }

    internal static void Start()
    {
        // Law 4.9: wipe legacy enabled=true that was never human On.
        EnforceHumanOptInGate();
        EnsureTimer();
        lock (Gate)
        {
            var s = LoadUnlocked();
            if (!s.Enabled || !s.HumanOptIn) return;
        }
        Reschedule();
    }

    /// <summary>Force off when prefs say enabled but human never opted in (or legacy file).</summary>
    internal static void EnforceHumanOptInGate()
    {
        lock (Gate)
        {
            var s = LoadUnlocked();
            if (!s.Enabled) return;
            if (s.HumanOptIn) return;
            s.Enabled = false;
            SaveUnlocked(s);
            RhinoApp.WriteLine(
                "OOO: AutoSeal was on without human On - turned off (Law 4.9). Pick On to enable.");
        }
    }

    internal static void StopTimer()
    {
        _timer?.Dispose();
        _timer = null;
    }

    /// <summary>Enable auto-seal. Interval in minutes (or hours*60). Prefix optional.</summary>
    internal static Settings Enable(int intervalMinutes, string? namePrefix = null)
    {
        var minutes = ClampMinutes(intervalMinutes);
        Settings next;
        lock (Gate)
        {
            var s = LoadUnlocked();
            s.Enabled = true;
            s.HumanOptIn = true;
            s.IntervalMinutes = minutes;
            if (!string.IsNullOrWhiteSpace(namePrefix))
                s.NamePrefix = SanitizePrefix(namePrefix!) ?? "Auto";
            SaveUnlocked(s);
            next = Clone(s);
        }
        EnsureTimer();
        Reschedule();
        RhinoApp.WriteLine($"OOO: AutoSeal on - every {FormatInterval(next.IntervalMinutes)} · {StatusLine()}");
        return next;
    }

    internal static Settings Disable()
    {
        Settings next;
        lock (Gate)
        {
            var s = LoadUnlocked();
            s.Enabled = false;
            s.HumanOptIn = false;
            SaveUnlocked(s);
            next = Clone(s);
        }
        StopTimer();
        EnsureTimer();
        RhinoApp.WriteLine("OOO: AutoSeal off.");
        return next;
    }

    internal static Settings SetIntervalMinutes(int intervalMinutes)
    {
        var minutes = ClampMinutes(intervalMinutes);
        Settings next;
        lock (Gate)
        {
            var s = LoadUnlocked();
            s.IntervalMinutes = minutes;
            if (s.Enabled)
                s.Enabled = true;
            SaveUnlocked(s);
            next = Clone(s);
        }
        if (next.Enabled)
            Reschedule();
        RhinoApp.WriteLine($"OOO: AutoSeal interval = {FormatInterval(next.IntervalMinutes)}");
        return next;
    }

    internal static Settings SetNamePrefix(string prefix)
    {
        Settings next;
        lock (Gate)
        {
            var s = LoadUnlocked();
            s.NamePrefix = SanitizePrefix(prefix) ?? "Auto";
            SaveUnlocked(s);
            next = Clone(s);
        }
        RhinoApp.WriteLine($"OOO: AutoSeal name prefix = \"{next.NamePrefix}\"");
        return next;
    }

    internal static string FormatInterval(int minutes)
    {
        if (minutes >= 60 && minutes % 60 == 0)
        {
            var h = minutes / 60;
            return h == 1 ? "1 hour" : $"{h} hours";
        }
        return minutes == 1 ? "1 minute" : $"{minutes} minutes";
    }

    internal static int ClampMinutes(int minutes)
    {
        if (minutes < 1) return 1;
        if (minutes > 10080) return 10080;
        return minutes;
    }

    private static void EnsureTimer()
    {
        if (_timer is not null) return;
        _timer = new Timer(_ => OnTick(), null, Timeout.Infinite, Timeout.Infinite);
    }

    private static void Reschedule()
    {
        EnsureTimer();
        int minutes;
        lock (Gate)
        {
            var s = LoadUnlocked();
            if (!s.Enabled || !s.HumanOptIn)
            {
                _timer?.Change(Timeout.Infinite, Timeout.Infinite);
                return;
            }
            minutes = ClampMinutes(s.IntervalMinutes);
        }
        var ms = (int)Math.Min(int.MaxValue, TimeSpan.FromMinutes(minutes).TotalMilliseconds);
        _timer?.Change(ms, ms);
    }

    private static void OnTick()
    {
        if (Interlocked.Exchange(ref _tickBusy, 1) == 1) return;
        try
        {
            TryAutoSealNow(quiet: true);
        }
        finally
        {
            Interlocked.Exchange(ref _tickBusy, 0);
        }
    }

    /// <summary>Seal tip now if enabled (or forced). Skips when tip already sealed.</summary>
    internal static bool TryAutoSealNow(bool quiet, bool force = false)
    {
        Settings s;
        lock (Gate)
            s = Clone(LoadUnlocked());
        if (!force && (!s.Enabled || !s.HumanOptIn)) return false;

        var doc = RhinoDoc.ActiveDoc;
        if (doc is null) return false;
        var session = DocumentSession.ForDocument(doc.RuntimeSerialNumber);
        if (string.IsNullOrWhiteSpace(session.ProjectId)) return false;
        if (!OooRhinoFeature.LandEnabled && !OooRhinoFeature.ForwardEnabled) return false;
        if (session.CommandCaptureDepth > 0) return false;
        if (session.AccessPaused) return false;

        var tip = session.TimelineHead;
        if (string.IsNullOrWhiteSpace(tip))
        {
            try
            {
                var client = OooRhinoPlugin.Instance.Client;
                if (client is not null)
                    tip = client.GetHistoryAsync(session.ProjectId!, session.TimelineId)
                        .GetAwaiter().GetResult().TimelineHead;
            }
            catch
            {
                return false;
            }
        }

        if (string.IsNullOrWhiteSpace(tip)) return false;
        if (SealStore.TryGet(session.ProjectId!, tip!, out _)) return false;
        if (!force
            && !string.IsNullOrEmpty(s.LastRecordId)
            && string.Equals(s.LastRecordId, tip, StringComparison.Ordinal))
            return false;

        string name;
        int seq;
        lock (Gate)
        {
            var cur = LoadUnlocked();
            cur.Seq = Math.Max(0, cur.Seq) + 1;
            seq = cur.Seq;
            name = BuildName(cur, seq);
            SaveUnlocked(cur);
        }

        var ok = SoftSealService.TrySeal(
            session,
            tip!,
            name,
            skipIfAlreadySealed: true,
            quiet: quiet,
            kind: SoftSealService.SealKind.Session,
            doc: doc);

        if (!ok) return false;

        lock (Gate)
        {
            var cur = LoadUnlocked();
            cur.LastSealUtc = DateTime.UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'");
            cur.LastRecordId = tip;
            SaveUnlocked(cur);
        }

        if (!quiet)
            RhinoApp.WriteLine($"OOO: AutoSeal \"{name}\" @ {tip}");
        return true;
    }

    private static string BuildName(Settings s, int seq)
    {
        var prefix = string.IsNullOrWhiteSpace(s.NamePrefix) ? "Auto" : s.NamePrefix.Trim();
        var stamp = DateTime.Now.ToString("yyyy-MM-dd HH:mm");
        return $"{prefix} · #{seq} · {stamp}";
    }

    private static string NextNamePreview(Settings s)
    {
        var prefix = string.IsNullOrWhiteSpace(s.NamePrefix) ? "Auto" : s.NamePrefix.Trim();
        return $"{prefix} · #{s.Seq + 1} · {DateTime.Now:yyyy-MM-dd HH:mm}";
    }

    private static string? SanitizePrefix(string raw)
    {
        var t = raw.Trim();
        if (t.Length == 0) return null;
        if (t.Length > 40) t = t.Substring(0, 40).Trim();
        return t;
    }

    private static Settings LoadUnlocked()
    {
        try
        {
            var path = OooLocalStore.PathFor(FileName);
            if (!File.Exists(path)) return new Settings();
            var json = File.ReadAllText(path);
            var s = JsonSerializer.Deserialize<Settings>(json, JsonOptions) ?? new Settings();
            s.IntervalMinutes = ClampMinutes(s.IntervalMinutes <= 0 ? 30 : s.IntervalMinutes);
            if (string.IsNullOrWhiteSpace(s.NamePrefix)) s.NamePrefix = "Auto";
            // Legacy auto-seal.json had enabled without human_opt_in - treat as off until On.
            if (s.Enabled && !s.HumanOptIn)
                s.Enabled = false;
            return s;
        }
        catch
        {
            return new Settings();
        }
    }

    private static void SaveUnlocked(Settings s)
    {
        try
        {
            var path = OooLocalStore.PathFor(FileName);
            File.WriteAllText(path, JsonSerializer.Serialize(s, JsonOptions));
        }
        catch
        {
            // best-effort prefs
        }
    }

    private static Settings Clone(Settings s) => new()
    {
        Enabled = s.Enabled,
        HumanOptIn = s.HumanOptIn,
        IntervalMinutes = s.IntervalMinutes,
        NamePrefix = s.NamePrefix,
        Seq = s.Seq,
        LastSealUtc = s.LastSealUtc,
        LastRecordId = s.LastRecordId,
    };
}
