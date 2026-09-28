using System;
using System.IO;
using System.Text.Json;
using System.Text.Json.Nodes;
using Ooo.Client;

namespace Ooo.Rhino;

/// <summary>Local ~/.esi/hey-dood.json voice settings (never sent to Esi).</summary>
internal static class HeyDoodConfig
{
    internal readonly struct PttSettings
    {
        public bool Enabled { get; init; }
        public bool ContinuousListen { get; init; }
        public string Chord { get; init; }
        public string[] FallbackChords { get; init; }

        public static PttSettings Default => new()
        {
            Enabled = true,
            ContinuousListen = false,
            Chord = HeyDoodPttChord.DefaultChord,
            FallbackChords = HeyDoodPttChord.DefaultFallbacks,
        };
    }

    static string FilePath()
    {
        var home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        return Path.Combine(home, ".esi", "hey-dood.json");
    }

    public static string ReadJsonText()
    {
        try
        {
            return DurableConfigFile.ReadValidText(FilePath()) ?? "";
        }
        catch
        {
            return "";
        }
    }

    static bool? ReadBool(JsonNode? node)
    {
        if (node is not JsonValue value) return null;
        return value.TryGetValue<bool>(out var parsed) ? parsed : null;
    }

    public static PttSettings ReadPtt(string? json = null)
    {
        var fromDisk = json is null;
        json ??= ReadJsonText();
        if (string.IsNullOrWhiteSpace(json)) return PttSettings.Default;
        try
        {
            var root = JsonNode.Parse(json) as JsonObject;
            var ptt = root?["ptt"] as JsonObject;
            if (ptt is null) return PttSettings.Default;
            var def = PttSettings.Default;
            var enabledFlag = ReadBool(ptt["enabled"]);
            var enabled = enabledFlag ?? def.Enabled;
            var continuous = ReadBool(ptt["continuous_listen"]) == true;
            var chord = ptt["chord"]?.GetValue<string>()?.Trim();
            if (string.IsNullOrWhiteSpace(chord)) chord = def.Chord;
            var fallbacks = new System.Collections.Generic.List<string>();
            if (ptt["fallback_chords"] is JsonArray arr)
            {
                foreach (var item in arr)
                {
                    var s = item?.GetValue<string>()?.Trim();
                    if (!string.IsNullOrWhiteSpace(s)) fallbacks.Add(s!);
                }
            }
            var migrated = false;
            if (HeyDoodPttChord.IsRetiredShowDesktop(chord))
            {
                chord = HeyDoodPttChord.DefaultChord;
                migrated = true;
                if (HeyDoodPttChord.ShouldResetFallbacks(fallbacks))
                {
                    fallbacks.Clear();
                    fallbacks.AddRange(def.FallbackChords);
                }
                else
                {
                    fallbacks.RemoveAll(HeyDoodPttChord.IsRetiredShowDesktop);
                    if (fallbacks.Count == 0) fallbacks.AddRange(def.FallbackChords);
                }
            }
            if (fallbacks.Count == 0) fallbacks.AddRange(def.FallbackChords);
            var settings = new PttSettings
            {
                Enabled = enabled,
                ContinuousListen = continuous,
                Chord = chord!,
                FallbackChords = fallbacks.ToArray(),
            };
            // Testers who already saved Win+D (Show Desktop) are rewritten to Ctrl+Shift+Space.
            if (migrated && fromDisk) WritePtt(settings);
            return settings;
        }
        catch
        {
            return PttSettings.Default;
        }
    }

    public static void WritePtt(PttSettings settings)
    {
        try
        {
            var path = FilePath();
            JsonObject root;
            var existing = ReadJsonText();
            if (string.IsNullOrWhiteSpace(existing))
                root = new JsonObject();
            else
                root = JsonNode.Parse(existing) as JsonObject ?? new JsonObject();
            var fallbacks = new JsonArray();
            foreach (var c in settings.FallbackChords)
                fallbacks.Add(c);
            root["ptt"] = new JsonObject
            {
                ["enabled"] = settings.Enabled,
                ["continuous_listen"] = settings.ContinuousListen,
                ["chord"] = settings.Chord,
                ["fallback_chords"] = fallbacks,
            };
            var dir = Path.GetDirectoryName(path)!;
            Directory.CreateDirectory(dir);
            File.WriteAllText(path, root.ToJsonString(new JsonSerializerOptions { WriteIndented = true }), new System.Text.UTF8Encoding(false));
        }
        catch
        {
            /* local profile only */
        }
    }
}
