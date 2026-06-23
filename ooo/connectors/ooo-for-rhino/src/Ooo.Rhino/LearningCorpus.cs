using System;
using System.Collections.Generic;

namespace Ooo.Rhino;

/// <summary>
/// Frozen golden learning journal — simulates enough real Rhino usage to regression-test capture policy
/// promotion without depending on a live user's <c>learning.jsonl</c>. Any connector heuristic that uses
/// learned command classes must keep this corpus green in <see cref="OooSelfTestCommand"/>.
/// </summary>
internal static class LearningCorpus
{
    private static readonly string Ts = "2026-01-01T00:00:00Z";

    /// <summary>Representative capture/reshape events from Trim, Mirror, Move, and a learned custom op.</summary>
    internal static IReadOnlyList<LearningJournal.Event> GoldenEvents { get; } = BuildGolden();

    internal static CommandBehaviorModel GoldenModel() => CommandBehaviorModel.BuildFrom(GoldenEvents);

    private static IReadOnlyList<LearningJournal.Event> BuildGolden()
    {
        var list = new List<LearningJournal.Event>();

        for (var i = 0; i < 6; i++)
            list.Add(Capture("Trim", moved: 0, created: 1, removed: 2));

        for (var i = 0; i < 6; i++)
            list.Add(Capture("Mirror", moved: 0, created: 1, removed: 0));

        for (var i = 0; i < 10; i++)
            list.Add(Capture("Move", moved: 2, created: 0, removed: 0));

        // Plugin-specific boolean — no bootstrap seed; policy must promote from journal alone.
        for (var i = 0; i < 5; i++)
            list.Add(Capture("CustomBoolean", moved: 0, created: 1, removed: 2));

        list.Add(new LearningJournal.Event
        {
            Type = "reshape",
            Command = "Fillet",
            Reshaped = 1,
            Ts = Ts,
        });

        return list;
    }

    private static LearningJournal.Event Capture(string command, int moved, int created, int removed) =>
        new()
        {
            Type = "capture",
            Command = command,
            Moved = moved,
            Created = created,
            Removed = removed,
            Ts = Ts,
        };
}
