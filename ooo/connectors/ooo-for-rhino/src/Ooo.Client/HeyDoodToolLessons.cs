using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;

namespace Ooo.Client;

/// <summary>
/// Canonical tool lessons from <c>ooo/connectors/shared/hey-dood-tool-lessons.json</c>.
/// Keyword scoring: longest matching keyword wins, host filter applied first.
/// </summary>
public static class HeyDoodToolLessons
{
    sealed class CorpusEntry
    {
        public string Id { get; set; } = "";
        public string Host { get; set; } = "";
        public string[] Keywords { get; set; } = Array.Empty<string>();
        public string Speak { get; set; } = "";
        public string[] Steps { get; set; } = Array.Empty<string>();
        public MarkJson? Mark { get; set; }
        [JsonPropertyName("sketch_related")]
        public bool SketchRelated { get; set; }
        [JsonPropertyName("command_name")]
        public string? CommandName { get; set; }
    }

    sealed class MarkJson
    {
        public string Kind { get; set; } = "arrow";
        public double Nx { get; set; }
        public double Ny { get; set; }
        public string Label { get; set; } = "";
    }

    sealed class CorpusRoot
    {
        public CorpusEntry[] Lessons { get; set; } = Array.Empty<CorpusEntry>();
    }

    static CorpusEntry[]? _cached;

    static CorpusEntry[] Load()
    {
        if (_cached is not null) return _cached;
        try
        {
            var asm = typeof(HeyDoodToolLessons).GetTypeInfo().Assembly;
            var name = asm.GetManifestResourceNames()
                .FirstOrDefault(n => n.EndsWith("hey-dood-tool-lessons.json", StringComparison.OrdinalIgnoreCase));
            if (name is null) return _cached = Array.Empty<CorpusEntry>();
            using var stream = asm.GetManifestResourceStream(name);
            if (stream is null) return _cached = Array.Empty<CorpusEntry>();
            using var reader = new StreamReader(stream);
            var json = reader.ReadToEnd();
            var root = JsonSerializer.Deserialize<CorpusRoot>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
            _cached = root?.Lessons ?? Array.Empty<CorpusEntry>();
            return _cached;
        }
        catch
        {
            return _cached = Array.Empty<CorpusEntry>();
        }
    }

    static string NormTopic(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return "";
        var lower = text.ToLowerInvariant();
        lower = Regex.Replace(lower, @"[^a-z0-9\s]", " ");
        return Regex.Replace(lower, @"\s+", " ").Trim();
    }

    static string Pad(string normalized) => " " + normalized + " ";

    /// <summary>Match a corpus lesson or null when no keyword hits.</summary>
    public static HeyDoodCoach.Lesson? Match(string host, string? topic)
    {
        var resolved = host == "illustrator" ? "illustrator" : "rhino";
        var text = Pad(NormTopic(topic));
        if (text.Trim().Length == 0) return null;
        CorpusEntry? best = null;
        var bestScore = 0;
        foreach (var entry in Load())
        {
            if (entry.Host != resolved && entry.Host != "both") continue;
            foreach (var rawKw in entry.Keywords)
            {
                var kw = NormTopic(rawKw);
                if (kw.Length == 0) continue;
                var needle = Pad(kw);
                if (text.IndexOf(needle, StringComparison.Ordinal) < 0) continue;
                if (kw.Length > bestScore)
                {
                    bestScore = kw.Length;
                    best = entry;
                }
            }
        }
        if (best is null) return null;
        return ToLesson(best, resolved);
    }

    /// <summary>Reload a corpus lesson by id so a later how-to step can continue. Null when unknown.</summary>
    public static HeyDoodCoach.Lesson? ById(string? id)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        foreach (var entry in Load())
        {
            if (!string.Equals(entry.Id, id, StringComparison.Ordinal)) continue;
            var host = entry.Host == "illustrator" ? "illustrator" : "rhino";
            return ToLesson(entry, host);
        }
        return null;
    }

    static HeyDoodCoach.Lesson ToLesson(CorpusEntry entry, string host)
    {
        HeyDoodCoach.Mark? mark = null;
        if (entry.Mark is not null)
        {
            mark = new HeyDoodCoach.Mark
            {
                Kind = entry.Mark.Kind == "circle" ? "circle" : "arrow",
                Nx = Clamp01(entry.Mark.Nx),
                Ny = Clamp01(entry.Mark.Ny),
                Label = string.IsNullOrWhiteSpace(entry.Mark.Label) ? "Here" : entry.Mark.Label.Trim(),
            };
        }
        return new HeyDoodCoach.Lesson
        {
            Host = host,
            Id = entry.Id,
            Speak = entry.Speak,
            Steps = entry.Steps ?? Array.Empty<string>(),
            Command = string.IsNullOrWhiteSpace(entry.CommandName) ? "" : entry.CommandName.Trim(),
            Draw = mark,
            ExecutesGeometry = false,
        };
    }

    static double Clamp01(double value)
    {
        if (double.IsNaN(value) || double.IsInfinity(value)) return 0.5;
        if (value < 0) return 0;
        if (value > 1) return 1;
        return value;
    }

    /// <summary>Test hook: count shipped lessons.</summary>
    public static int CorpusCount() => Load().Length;
}
