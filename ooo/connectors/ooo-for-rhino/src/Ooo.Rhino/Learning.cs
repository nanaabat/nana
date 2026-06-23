using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ooo.Rhino;

/// <summary>
/// OOO's memory-infrastructure learning layer. It is observation-only by design: capture and land stay
/// correct via direct document diffing, while the journal accumulates evidence about how each Rhino
/// command behaves (does it create? consume inputs? only move?). Over time the <see cref="CommandBehaviorModel"/>
/// turns that evidence into per-command tendencies and confidence — the foundation for OOO getting
/// smarter without anyone hard-coding command names, and the data the firewalled self-test replays.
/// </summary>
internal static class LearningJournal
{
    private const string FileName = "learning.jsonl";
    private static readonly object Gate = new();

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    internal sealed class Event
    {
        [JsonPropertyName("type")] public string Type { get; set; } = "";
        [JsonPropertyName("command")] public string? Command { get; set; }
        [JsonPropertyName("moved")] public int Moved { get; set; }
        [JsonPropertyName("created")] public int Created { get; set; }
        [JsonPropertyName("removed")] public int Removed { get; set; }
        [JsonPropertyName("reshaped")] public int Reshaped { get; set; }
        [JsonPropertyName("repaired")] public int Repaired { get; set; }
        [JsonPropertyName("applied")] public int Applied { get; set; }
        [JsonPropertyName("skipped")] public int Skipped { get; set; }
        [JsonPropertyName("hidden")] public int Hidden { get; set; }
        [JsonPropertyName("rebuilt_from_pool")] public int RebuiltFromPool { get; set; }
        [JsonPropertyName("ts")] public string Ts { get; set; } = "";
    }

    internal static void RecordCapture(string? command, int moved, int created, int removed) =>
        Append(new Event { Type = "capture", Command = command, Moved = moved, Created = created, Removed = removed });

    /// <summary>
    /// Note that an operation reshaped geometry the connector recovered via drift detection. Command may be
    /// empty/null for a panel/drag/scripted edit — exactly the "we weren't told, we observed it" case. This
    /// is how OOO builds knowledge of which (even unfamiliar) operations change shape.
    /// </summary>
    internal static void RecordReshape(string? command, int reshaped) =>
        Append(new Event { Type = "reshape", Command = string.IsNullOrWhiteSpace(command) ? "(observed/no-command)" : command, Reshaped = reshaped });

    /// <summary>Timeline gap closed — baseline, pre-remove, or Undo taught OOO a missing birth.</summary>
    internal static void RecordRepair(string reason, int repaired) =>
        Append(new Event { Type = "repair", Command = reason, Repaired = repaired });

    /// <summary>Land replay diverged from observed ground truth; auto-corrected on idle.</summary>
    internal static void RecordSelfCorrect(int nodes, string recordId) =>
        Append(new Event { Type = "self_correct", Command = ShortRecord(recordId), Repaired = nodes });

    private static string ShortRecord(string id) =>
        id.Length > 12 ? id.Substring(id.Length - 12) : id;

    internal static void RecordLand(int applied, int skipped, int hidden, int rebuiltFromPool) =>
        Append(new Event
        {
            Type = "land",
            Applied = applied,
            Skipped = skipped,
            Hidden = hidden,
            RebuiltFromPool = rebuiltFromPool,
        });

    private static void Append(Event ev)
    {
        ev.Ts = DateTime.UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'");
        try
        {
            lock (Gate)
            {
                var line = JsonSerializer.Serialize(ev, JsonOptions);
                File.AppendAllText(OooLocalStore.PathFor(FileName), line + Environment.NewLine);
            }
        }
        catch
        {
            // Learning is best-effort; never interfere with capture/land.
        }
    }

    internal static IReadOnlyList<Event> ReadAll()
    {
        var path = OooLocalStore.PathFor(FileName);
        if (!File.Exists(path)) return Array.Empty<Event>();

        var list = new List<Event>();
        try
        {
            lock (Gate)
            {
                foreach (var line in File.ReadAllLines(path))
                {
                    if (string.IsNullOrWhiteSpace(line)) continue;
                    Event? ev;
                    try { ev = JsonSerializer.Deserialize<Event>(line, JsonOptions); }
                    catch { continue; }
                    if (ev is not null) list.Add(ev);
                }
            }
        }
        catch
        {
            return Array.Empty<Event>();
        }

        return list;
    }
}

/// <summary>
/// Aggregates capture observations into per-command tendencies. This is how OOO "learns" which
/// operations consume their inputs (Boolean/Trim/Split), which spawn copies (Copy/Paste/Array/Mirror),
/// and which only move things — so future work can raise confidence and propose handling for
/// similar, not-yet-seen commands instead of relying on a fixed list.
/// </summary>
internal sealed class CommandBehaviorModel
{
    internal sealed class Tendency
    {
        public string Command = "";
        public int Observations;
        public int TimesCreated;
        public int TimesRemoved;
        public int TimesMovedOnly;
        public int TimesReshaped;

        public double CreateRate => Observations == 0 ? 0 : (double)TimesCreated / Observations;
        public double RemoveRate => Observations == 0 ? 0 : (double)TimesRemoved / Observations;

        /// <summary>Best-guess classification from accumulated evidence.</summary>
        public string Class =>
            Observations == 0 ? (TimesReshaped > 0 ? "reshapes-geometry" : "unknown")
            : RemoveRate >= 0.6 ? "consumes-inputs"
            : CreateRate >= 0.6 ? "spawns-objects"
            : TimesMovedOnly >= Observations * 0.6 ? "moves-only"
            : "mixed";

        public string Confidence =>
            Observations >= 5 ? "high" : Observations >= 2 ? "medium" : "low";
    }

    private readonly Dictionary<string, Tendency> _byCommand =
        new(StringComparer.OrdinalIgnoreCase);

    internal static CommandBehaviorModel Build() => BuildFrom(LearningJournal.ReadAll());

    /// <summary>Build a model from a fixed event set (golden corpus, sandbox replay).</summary>
    internal static CommandBehaviorModel BuildFrom(IEnumerable<LearningJournal.Event> events)
    {
        var model = new CommandBehaviorModel();
        foreach (var ev in events)
        {
            if (ev.Type != "capture" && ev.Type != "reshape" && ev.Type != "self_correct") continue;
            if (string.IsNullOrWhiteSpace(ev.Command)) continue;
            if (!model._byCommand.TryGetValue(ev.Command!, out var t))
            {
                t = new Tendency { Command = ev.Command! };
                model._byCommand[ev.Command!] = t;
            }

            if (ev.Type == "reshape")
            {
                t.TimesReshaped++;
                continue;
            }

            t.Observations++;
            if (ev.Created > 0) t.TimesCreated++;
            if (ev.Removed > 0) t.TimesRemoved++;
            if (ev.Created == 0 && ev.Removed == 0 && ev.Moved > 0) t.TimesMovedOnly++;
        }

        return model;
    }

    internal Tendency? For(string? command) =>
        string.IsNullOrWhiteSpace(command) ? null
        : _byCommand.TryGetValue(command!, out var t) ? t : null;

    internal IReadOnlyList<Tendency> All() =>
        _byCommand.Values.OrderByDescending(t => t.Observations).ToList();
}

/// <summary>
/// When OOO recovers a change from observation alone (panel edit, unrecognized reshape) and has little or
/// no prior evidence for the triggering context, prefix the timeline label so testers see that the Time
/// Machine caught something without being told the command. Learning stays advisory — this only affects labels.
/// </summary>
internal static class UnfamiliarEdit
{
    private const string Prefix = "Recovered edit";
    private static CommandBehaviorModel? _cached;
    private static DateTime _cacheUtc = DateTime.MinValue;
    private static readonly TimeSpan CacheTtl = TimeSpan.FromSeconds(30);

    /// <summary>
    /// Decorate a capture label when the edit was observed (no/low-confidence command) or is a reshape
    /// recovered via geometry drift detection.
    /// </summary>
    internal static string DecorateLabel(string baseLabel, string? command, bool reshapeOrIdleObserved)
    {
        if (!ShouldMarkUnfamiliar(command, reshapeOrIdleObserved))
            return baseLabel;
        return $"{Prefix}: {baseLabel}";
    }

    internal static bool ShouldMarkUnfamiliar(string? command, bool reshapeOrIdleObserved)
    {
        if (reshapeOrIdleObserved)
            return true;

        if (string.IsNullOrWhiteSpace(command))
            return true;

        var model = CachedModel();
        var tendency = model.For(command);
        if (tendency is null)
            return true;

        // Medium/high confidence means we've seen this command enough — don't nag.
        return tendency.Observations < 2;
    }

    private static CommandBehaviorModel CachedModel()
    {
        var now = DateTime.UtcNow;
        if (_cached is null || now - _cacheUtc > CacheTtl)
        {
            _cached = CommandBehaviorModel.Build();
            _cacheUtc = now;
        }
        return _cached;
    }
}
