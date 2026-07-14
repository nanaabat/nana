using System;
using System.Text;

namespace Ooo.Rhino;

/// <summary>Creative, human-friendly branch names — auto-suggested on fork, user-editable anytime.</summary>
internal static class BranchNaming
{
    private static readonly string[] Flavors =
    {
        "What-if", "Sideline", "Parallel", "Elsewhere", "Offshoot",
        "Alt path", "Exploration", "Variant", "Another take", "Side quest",
        "Detour", "Draft B", "Timeline B", "Forked idea", "Ghost path",
        "B-side", "Tangent", "Spare future", "Could-have-been",
    };

    /// <summary>ORWD explore from main Now — short, action-oriented name.</summary>
    public static string SuggestExplore(string? forkLabel, string? projectId = null, string? timelineId = null)
    {
        var topic = TopicFromForkLabel(forkLabel);
        var seed = $"{projectId ?? ""}|{timelineId ?? ""}|explore";
        var flavors = new[] { "Explore", "What-if", "Draft path", "Try this", "Side path" };
        var flavor = flavors[Math.Abs(seed.GetHashCode()) % flavors.Length];
        return string.IsNullOrEmpty(topic) || topic == "fork point"
            ? flavor
            : $"{flavor} · {topic}";
    }

    /// <summary>Suggest a creative name from the fork moment (stable topic, varied flavor).</summary>
    public static string Suggest(string? forkLabel, string? projectId = null, string? timelineId = null)
    {
        var topic = TopicFromForkLabel(forkLabel);
        var flavor = PickFlavor(forkLabel, projectId, timelineId);
        return string.IsNullOrEmpty(topic) ? flavor : $"{flavor} · {topic}";
    }

    /// <summary>ORWD explore naming — same family of suggestions, explore-flavored.</summary>
    public static string SuggestExplore(string? forkLabel, string? projectId = null, string? timelineId = null)
    {
        var topic = TopicFromForkLabel(forkLabel);
        var flavor = PickFlavor($"explore|{forkLabel}", projectId, timelineId);
        var explore = flavor.StartsWith("Exploration", StringComparison.OrdinalIgnoreCase)
            ? flavor
            : $"Explore · {flavor}";
        return string.IsNullOrEmpty(topic) ? explore : $"{explore} · {topic}";
    }

    /// <summary>Normalize user input; empty → null (caller uses suggestion).</summary>
    public static string? Sanitize(string? name)
    {
        if (string.IsNullOrWhiteSpace(name)) return null;
        var s = name.Trim().Replace('\n', ' ').Replace('\r', ' ');
        while (s.IndexOf("  ", StringComparison.Ordinal) >= 0)
            s = s.Replace("  ", " ");
        if (s.Length > 56) s = s.Substring(0, 56).TrimEnd();
        return s.Length == 0 ? null : s;
    }

    private static string PickFlavor(string? forkLabel, string? projectId, string? timelineId)
    {
        var seed = $"{projectId ?? ""}|{timelineId ?? ""}|{forkLabel ?? ""}";
        var idx = Math.Abs(seed.GetHashCode()) % Flavors.Length;
        return Flavors[idx];
    }

    private static string TopicFromForkLabel(string? forkLabel)
    {
        if (string.IsNullOrWhiteSpace(forkLabel)) return "fork point";

        var s = forkLabel.Trim();
        foreach (var prefix in new[] { "[saved] ", "[fork] ", "[branch start] " })
        {
            if (s.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                s = s.Substring(prefix.Length).TrimStart();
        }

        // "Move (2 objects): extrusion, extrusion" → "Move · 2 extrusions"
        var paren = s.IndexOf('(');
        if (paren > 0 && s.IndexOf(')', paren) > paren)
        {
            var action = s.Substring(0, paren).TrimEnd(' ', ':');
            var inside = s.Substring(paren + 1, s.IndexOf(')', paren) - paren - 1).Trim();
            if (inside.IndexOf("object", StringComparison.OrdinalIgnoreCase) >= 0)
                return $"{action} · {inside}";
        }

        var colon = s.IndexOf(':');
        if (colon > 0)
        {
            var left = s.Substring(0, colon).Trim();
            var right = s.Substring(colon + 1).Trim();
            if (right.Length > 28)
                right = right.Substring(0, 25) + "…";
            return string.IsNullOrEmpty(right) ? left : $"{left} · {right}";
        }

        return s.Length > 40 ? s.Substring(0, 37) + "…" : s;
    }
}
