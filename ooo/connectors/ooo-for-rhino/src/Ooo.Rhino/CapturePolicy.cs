using System;
using System.Collections.Generic;

namespace Ooo.Rhino;

/// <summary>
/// Three-tier capture policy for unfamiliar commands:
/// 1) Bootstrap seeds (always trusted — shipped with the connector),
/// 2) Learned command class from <see cref="CommandBehaviorModel"/> (medium+ confidence),
/// 3) Diff-shape inference at command-end when the command name is unknown or misreported.
/// Generic document diffing remains authoritative; this only tunes reshape/destructive handling.
/// </summary>
internal static class CapturePolicy
{
    private static readonly HashSet<string> BootstrapDestructive =
        new(StringComparer.OrdinalIgnoreCase)
        {
            "Delete", "Trim", "Split",
        };

    private static readonly HashSet<string> BootstrapSpawn =
        new(StringComparer.OrdinalIgnoreCase)
        {
            "Mirror", "Copy", "Paste", "Rectangle", "Circle", "Polyline", "Line",
            "ExtrudeCrv", "Extrude",
        };

    internal static bool IsDestructive(string? command, CommandBehaviorModel? model = null) =>
        IsBootstrapDestructive(command) || IsLearnedClass(command, "consumes-inputs", model);

    internal static bool IsSpawn(string? command, CommandBehaviorModel? model = null) =>
        IsBootstrapSpawn(command) || IsBootstrapSpawnPrefix(command) || IsLearnedClass(command, "spawns-objects", model);

    /// <summary>Command-end: combine name-based policy with what the document diff actually showed.</summary>
    internal static bool TreatAsDestructive(string? command, int created, int removed, int moved, CommandBehaviorModel? model = null) =>
        IsDestructive(command, model) || InferDestructiveFromDiff(created, removed, moved);

    internal static bool TreatAsSpawn(string? command, int created, int removed, int moved, CommandBehaviorModel? model = null) =>
        IsSpawn(command, model) || InferSpawnFromDiff(created, removed, moved);

    /// <summary>First time seeing a command: classify from this moment's diff alone (analogy path).</summary>
    internal static bool InferDestructiveFromDiff(int created, int removed, int moved) =>
        removed >= 1 && moved == 0 && (created == 0 || removed >= created);

    internal static bool InferSpawnFromDiff(int created, int removed, int moved) =>
        created >= 1 && removed == 0 && moved == 0;

    private static bool IsBootstrapDestructive(string? command)
    {
        if (string.IsNullOrWhiteSpace(command)) return false;
        if (BootstrapDestructive.Contains(command)) return true;
        return command.StartsWith("Boolean", StringComparison.OrdinalIgnoreCase);
    }

    private static bool IsBootstrapSpawn(string? command) =>
        !string.IsNullOrWhiteSpace(command) && BootstrapSpawn.Contains(command);

    private static bool IsBootstrapSpawnPrefix(string? command) =>
        !string.IsNullOrWhiteSpace(command) && command.StartsWith("Array", StringComparison.OrdinalIgnoreCase);

    private static bool IsLearnedClass(string? command, string className, CommandBehaviorModel? model)
    {
        if (string.IsNullOrWhiteSpace(command)) return false;
        model ??= CommandBehaviorModel.Build();
        var tendency = model.For(command);
        if (tendency is null) return false;
        if (tendency.Observations < 2) return false;
        return string.Equals(tendency.Class, className, StringComparison.Ordinal);
    }
}
