using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Ooo.Client;

/// <summary>
/// Hey Dood teacher. Mirrors <c>ooo/connectors/shared/hey-dood-coach.js</c>.
/// Points at a host control. Never emits a geometry command.
/// </summary>
public static class HeyDoodCoach
{
    /// <summary>Shipped Dood that must stay quiet until the teacher is proven.</summary>
    public const string ProtectedDoodVersion = "1.8.52";

    public sealed class Mark
    {
        public string Kind { get; set; } = "arrow";
        public double Nx { get; set; }
        public double Ny { get; set; }
        public string Label { get; set; } = "";
    }

    /// <summary>One point of a chrome stroke. Origin is the top-left of the view.</summary>
    public sealed class SketchPoint
    {
        public double Nx { get; set; }
        public double Ny { get; set; }
    }

    /// <summary>
    /// One user chrome stroke. Tool is pen, pointer, or eraser.
    /// Points are x and y in one space: normalized view for classify, pixels for erase.
    /// </summary>
    public sealed class ChromeMark
    {
        public List<SketchPoint> Points { get; set; } = new();
        public string Tool { get; set; } = "pen";
        public double Width { get; set; }
    }

    /// <summary>
    /// Doud's drawn suggestion. The host paints it. It never enters the file.
    /// </summary>
    public sealed class Suggestion
    {
        public string Label { get; set; } = "";
        public List<SketchPoint> Stroke { get; set; } = new();
    }

    public sealed class Lesson
    {
        public bool Heard { get; set; }
        public string Reason { get; set; } = "";
        /// <summary>my-turn, your-turn, connect, disconnect, seal, land, panel, version, or empty.</summary>
        public string Action { get; set; } = "";
        public string Host { get; set; } = "rhino";
        public string Id { get; set; } = "";
        public string Speak { get; set; } = "";
        public IReadOnlyList<string> Steps { get; set; } = Array.Empty<string>();
        /// <summary>The following step as one line of text. Not a second pointer.</summary>
        public string Next { get; set; } = "";
        /// <summary>Short tool name for the local how-to journal. Not geometry.</summary>
        public string Command { get; set; } = "";
        public Mark? Draw { get; set; }
        public Suggestion? Suggest { get; set; }
        /// <summary>stuck, make, or next. Stuck sketches together. Make points at a tool.</summary>
        public string Job { get; set; } = "next";
        public bool ExecutesGeometry { get; set; }
    }

    /// <summary>
    /// Protected unless the file says unlock true or the installed build was
    /// stamped with the voice buddy (buddy: "voice").
    /// </summary>
    public static bool ReadUxConsent(string? jsonText)
    {
        if (string.IsNullOrWhiteSpace(jsonText)) return false;
        return Regex.IsMatch(jsonText, "\"opted_in\"\\s*:\\s*true", RegexOptions.IgnoreCase)
            && !Regex.IsMatch(jsonText, "\"opted_in\"\\s*:\\s*false", RegexOptions.IgnoreCase);
    }

    public static bool ReadUnlock(string? jsonText)
    {
        if (string.IsNullOrWhiteSpace(jsonText)) return false;
        try
        {
            var unlockTrue = Regex.IsMatch(jsonText, "\"unlock\"\\s*:\\s*true", RegexOptions.IgnoreCase);
            var unlockFalse = Regex.IsMatch(jsonText, "\"unlock\"\\s*:\\s*false", RegexOptions.IgnoreCase);
            if (unlockTrue && !unlockFalse) return true;
            if (unlockTrue && unlockFalse) return false;
            return Regex.IsMatch(jsonText, "\"buddy\"\\s*:\\s*\"voice\"", RegexOptions.IgnoreCase);
        }
        catch
        {
            return false;
        }
    }

    public static Lesson? ParseVision(string host, string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try
        {
            using var doc = System.Text.Json.JsonDocument.Parse(json);
            var root = doc.RootElement;
            if (!root.TryGetProperty("speak", out var speakEl)) return null;
            var speak = Regex.Replace(speakEl.GetString() ?? "", @"\s+", " ").Trim();
            if (speak.Length == 0) return null;
            if (speak.Length > 500) speak = speak.Substring(0, 500);
            var steps = new List<string>();
            if (root.TryGetProperty("steps", out var stepsEl) && stepsEl.ValueKind == System.Text.Json.JsonValueKind.Array)
            {
                foreach (var stepEl in stepsEl.EnumerateArray())
                {
                    if (steps.Count >= 4) break;
                    var step = Regex.Replace(stepEl.GetString() ?? "", @"\s+", " ").Trim();
                    if (step.Length == 0) continue;
                    if (step.Length > 180) step = step.Substring(0, 180);
                    steps.Add(step);
                }
            }
            var next = "";
            if (root.TryGetProperty("next", out var nextEl) && nextEl.ValueKind == JsonValueKind.String)
            {
                next = Regex.Replace(nextEl.GetString() ?? "", @"\s+", " ").Trim();
                if (next.Length > 180) next = next.Substring(0, 180);
            }
            if (next.Length == 0 && steps.Count > 1) next = steps[1];
            if (steps.Count > 1) steps.RemoveRange(1, steps.Count - 1);
            Mark? mark = null;
            if (root.TryGetProperty("mark", out var markEl) && markEl.ValueKind == System.Text.Json.JsonValueKind.Object)
            {
                var kind = markEl.TryGetProperty("kind", out var kindEl) && kindEl.GetString() == "circle" ? "circle" : "arrow";
                var nx = markEl.TryGetProperty("nx", out var nxEl) && nxEl.TryGetDouble(out var nxVal) ? Clamp01(nxVal) : 0.5;
                var ny = markEl.TryGetProperty("ny", out var nyEl) && nyEl.TryGetDouble(out var nyVal) ? Clamp01(nyVal) : 0.5;
                var label = markEl.TryGetProperty("label", out var labelEl) ? (labelEl.GetString() ?? "Here") : "Here";
                label = Regex.Replace(label, @"\s+", " ").Trim();
                if (label.Length > 60) label = label.Substring(0, 60);
                mark = new Mark { Kind = kind, Nx = nx, Ny = ny, Label = label };
            }
            return new Lesson
            {
                Heard = true,
                Reason = "vision",
                Host = host == "illustrator" ? "illustrator" : "rhino",
                Id = "vision",
                Speak = speak,
                Steps = steps,
                Next = next,
                Draw = mark,
                Suggest = ParseSuggest(root),
                Job = ParseJob(root),
                ExecutesGeometry = false,
            };
        }
        catch
        {
            return null;
        }
    }

    /// <summary>A suggestion needs two or more points. A single dot is ignored.</summary>
    private static Suggestion? ParseSuggest(JsonElement root)
    {
        if (!root.TryGetProperty("suggest", out var sug) || sug.ValueKind != JsonValueKind.Object) return null;
        if (!sug.TryGetProperty("stroke", out var strokeEl) || strokeEl.ValueKind != JsonValueKind.Array) return null;
        var stroke = new List<SketchPoint>();
        foreach (var item in strokeEl.EnumerateArray())
        {
            if (stroke.Count >= 16) break;
            double nx;
            double ny;
            if (item.ValueKind == JsonValueKind.Array)
            {
                var pair = item.EnumerateArray().Take(2).ToArray();
                if (pair.Length < 2 || !pair[0].TryGetDouble(out nx) || !pair[1].TryGetDouble(out ny)) continue;
            }
            else if (item.ValueKind == JsonValueKind.Object)
            {
                if (!item.TryGetProperty("nx", out var nxEl) || !nxEl.TryGetDouble(out nx)) continue;
                if (!item.TryGetProperty("ny", out var nyEl) || !nyEl.TryGetDouble(out ny)) continue;
            }
            else continue;
            stroke.Add(new SketchPoint { Nx = Clamp01(nx), Ny = Clamp01(ny) });
        }
        if (stroke.Count < 2) return null;
        var label = sug.TryGetProperty("label", out var labelEl) ? (labelEl.GetString() ?? "Suggestion") : "Suggestion";
        label = Regex.Replace(label, @"\s+", " ").Trim();
        if (label.Length == 0) label = "Suggestion";
        if (label.Length > 60) label = label.Substring(0, 60);
        return new Suggestion { Label = label, Stroke = stroke };
    }

    private static double Clamp01(double value)
    {
        if (double.IsNaN(value) || double.IsInfinity(value)) return 0.5;
        if (value < 0) return 0;
        if (value > 1) return 1;
        return value;
    }

    public sealed class CallNameProfile
    {
        public string CallName { get; set; } = "";
        public bool AwaitingCallName { get; set; }
        public string PendingUtterance { get; set; } = "";
    }

    public sealed class CallNameProfilePatch
    {
        public string? CallName { get; set; }
        public bool? AwaitingCallName { get; set; }
        public string? PendingUtterance { get; set; }
    }

    public static CallNameProfile ReadCallNameProfile(string? jsonText)
    {
        if (string.IsNullOrWhiteSpace(jsonText)) return new CallNameProfile();
        try
        {
            using var doc = JsonDocument.Parse(jsonText);
            var root = doc.RootElement;
            var name = root.TryGetProperty("call_name", out var nameEl)
                ? Regex.Replace(nameEl.GetString() ?? "", @"\s+", " ").Trim()
                : "";
            if (name.Length > 40) name = name.Substring(0, 40);
            var awaiting = root.TryGetProperty("awaiting_call_name", out var awaitEl)
                && awaitEl.ValueKind == JsonValueKind.True;
            var pending = root.TryGetProperty("pending_utterance", out var pendingEl)
                ? Regex.Replace(pendingEl.GetString() ?? "", @"\s+", " ").Trim()
                : "";
            if (pending.Length > 240) pending = pending.Substring(0, 240);
            return new CallNameProfile { CallName = name, AwaitingCallName = awaiting, PendingUtterance = pending };
        }
        catch
        {
            return new CallNameProfile();
        }
    }

    public static string MergeProfileJson(string? jsonText, CallNameProfilePatch patch)
    {
        var map = new Dictionary<string, object>();
        if (!string.IsNullOrWhiteSpace(jsonText))
        {
            try
            {
                using var doc = JsonDocument.Parse(jsonText);
                foreach (var prop in doc.RootElement.EnumerateObject())
                {
                    map[prop.Name] = prop.Value.ValueKind switch
                    {
                        JsonValueKind.String => prop.Value.GetString() ?? "",
                        JsonValueKind.True => true,
                        JsonValueKind.False => false,
                        JsonValueKind.Number => prop.Value.GetDouble(),
                        _ => prop.Value.GetRawText(),
                    };
                }
            }
            catch
            {
                map.Clear();
            }
        }

        if (patch.CallName != null)
        {
            if (patch.CallName.Length > 0) map["call_name"] = patch.CallName;
            else map.Remove("call_name");
        }

        if (patch.AwaitingCallName.HasValue)
        {
            if (patch.AwaitingCallName.Value) map["awaiting_call_name"] = true;
            else map.Remove("awaiting_call_name");
        }

        if (patch.PendingUtterance != null)
        {
            if (patch.PendingUtterance.Length > 0) map["pending_utterance"] = patch.PendingUtterance;
            else map.Remove("pending_utterance");
        }

        return JsonSerializer.Serialize(map);
    }

    public static string MergeMicOkJson(string? jsonText)
    {
        var map = new Dictionary<string, object>();
        if (!string.IsNullOrWhiteSpace(jsonText))
        {
            try
            {
                using var doc = JsonDocument.Parse(jsonText);
                foreach (var prop in doc.RootElement.EnumerateObject())
                {
                    map[prop.Name] = prop.Value.ValueKind switch
                    {
                        JsonValueKind.String => prop.Value.GetString() ?? "",
                        JsonValueKind.True => true,
                        JsonValueKind.False => false,
                        JsonValueKind.Number => prop.Value.GetDouble(),
                        _ => prop.Value.GetRawText(),
                    };
                }
            }
            catch
            {
                map.Clear();
            }
        }

        map["mic_ok"] = true;
        return JsonSerializer.Serialize(map);
    }

    static string SanitizeCallName(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return "";
        var s = Norm(raw);
        s = WakeRegex.Replace(s, " ");
        s = Regex.Replace(s, @"\b(my name is|call me|i am|im|i m|this is|it is|its)\b", " ");
        s = Regex.Replace(s, @"\s+", " ").Trim();
        if (s.Length > 40) s = s.Substring(0, 40);
        if (s.Length < 2 || !Regex.IsMatch(s, @"^[a-z][a-z '\-]{1,39}$", RegexOptions.IgnoreCase)) return "";
        if (Regex.IsMatch(s, @"\bi did not\b")) return "";
        var words = s.Split(' ').Where(w => w.Length > 0).Take(3).ToArray();
        if (words.Any(w => w.Length < 2 || NameWord.IsMatch(w) || JunkNameWord.IsMatch(w))) return "";
        return string.Join(" ", words.Select(w => char.ToUpper(w[0]) + w.Substring(1)));
    }

    static readonly Regex NameWord = new(
        @"^(connect|reconnect|disconnect|seal|land|extrude|boolean|panel|version|pen|type|text|pathfinder|gumball|move|rotate|scale|trim|split|union|difference|dood|doud|dude|hey|please|stuck|help|unite|minus|open)$",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    static readonly Regex JunkNameWord = new(
        @"^(i|a|an|the|hey|hi|hello|yo|yes|no|ok|okay|uh|um|ah|er|hmm|what|may|call|you|your|did|not|dont|do|please|and|or|it|its|me|my|name|is|am|this|that|catch|quiet|silence|nothing|sorry|again|huh|nah|yep|nope)$",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    static bool LooksLikeRequest(string body)
    {
        if (string.IsNullOrWhiteSpace(body)) return false;
        var parsed = Parse("hey dood " + body);
        if (parsed.Action.Length > 0) return true;
        return Regex.IsMatch(body, @"\b(extrude|boolean|union|difference|scale|gumball|move|rotate|trim|split|seal|land|pen|type|text|pathfinder|unite|minus|stuck|sketch|draw|line|curve|polyline|pencil|anchor|bezier)\b");
    }

    static CallNameIntroResult AskForName(string host, string pending) => new()
    {
        Lesson = new Lesson
        {
            Heard = true,
            Reason = "intro",
            Action = "intro",
            Host = host,
            Id = "intro",
            Speak = "Hey, what may I call you?",
            ExecutesGeometry = false,
        },
        Patch = new CallNameProfilePatch { AwaitingCallName = true, PendingUtterance = pending ?? "" },
    };

    static CallNameIntroResult SavedName(string host, string name, string followUp) => new()
    {
        Lesson = new Lesson
        {
            Heard = true,
            Reason = "intro",
            Action = "intro-done",
            Host = host,
            Id = "intro-done",
            Speak = string.IsNullOrEmpty(followUp) ? "Hey, " + name + ". What do you need?" : "Hey, " + name + ".",
            ExecutesGeometry = false,
        },
        Patch = new CallNameProfilePatch { CallName = name, AwaitingCallName = false, PendingUtterance = "" },
        FollowUp = followUp ?? "",
    };

    /// <summary>
    /// Audio only. Command-line and panel text stay spelled Doud.
    /// SAPI and the neural voice both receive this string, so they say dude.
    /// </summary>
    public static string PronounceForSpeech(string? displayText)
    {
        if (string.IsNullOrWhiteSpace(displayText)) return "";
        return Regex.Replace(displayText, @"\b[Dd]oud\b", "dude");
    }

    /// <summary>Multilingual ear. Hears accented English. Decoder stays English.</summary>
    public const string EarModelSmall = "ggml-small.bin";

    /// <summary>English-only fallback until the multilingual ear is on disk.</summary>
    public const string EarModelBase = "ggml-base.en.bin";

    public const string EarModelTiny = "ggml-tiny.en.bin";

    /// <summary>
    /// Prefer the multilingual small model. Base and tiny still hear General American
    /// English, so they are only used until small has finished downloading.
    /// </summary>
    public static string PickEarModel(bool hasSmall, bool hasBase, bool hasTiny)
    {
        if (hasSmall) return EarModelSmall;
        if (hasBase) return EarModelBase;
        if (hasTiny) return EarModelTiny;
        return "";
    }

    /// <summary>
    /// Split a reply so the first sentence can play while the rest is still voiced.
    /// Short lines stay one piece. At most three chunks.
    /// </summary>
    public static IReadOnlyList<string> SplitForSpeech(string? displayText)
    {
        var text = Regex.Replace(displayText ?? "", @"\s+", " ").Trim();
        if (text.Length == 0) return Array.Empty<string>();
        if (text.Length <= 180) return new[] { text };
        var parts = new List<string>();
        var start = 0;
        for (var i = 0; i < text.Length && parts.Count < 2; i++)
        {
            var c = text[i];
            if (c != '.' && c != '?' && c != '!') continue;
            if (i + 1 < text.Length && text[i + 1] != ' ') continue;
            var slice = text.Substring(start, i - start + 1).Trim();
            if (slice.Length < 12) continue;
            parts.Add(slice);
            start = i + 1;
        }
        var rest = text.Substring(start).Trim();
        if (rest.Length > 0) parts.Add(rest);
        if (parts.Count == 0) parts.Add(text);
        return parts;
    }

    /// <summary>One short line when the vision teacher is off or does not answer.</summary>
    public const string VisionFallbackLine = "I cannot see the screen right now.";

    public static string WithVisionFallback(string? localSpeak)
    {
        var line = Regex.Replace(localSpeak ?? "", @"\s+", " ").Trim();
        if (line.Length == 0) return VisionFallbackLine;
        if (line.IndexOf(VisionFallbackLine, StringComparison.OrdinalIgnoreCase) >= 0) return line;
        return line + " " + VisionFallbackLine;
    }

    /// <summary>
    /// Hard commands and a corpus keyword hit stay local.
    /// Anything else goes to the vision teacher (one screenshot, then this lesson if that fails).
    /// </summary>
    public static bool WantsVision(Lesson lesson)
    {
        if (!lesson.Heard) return false;
        if (!string.IsNullOrEmpty(lesson.Action)) return false;
        if (lesson.Reason == "corpus" || lesson.Reason == "do") return false;
        return true;
    }

    /// <summary>Prefix a spoken line with the saved name.</summary>
    public static string Address(string? speak, string? callName)
    {
        var line = Regex.Replace(speak ?? "", @"\s+", " ").Trim();
        var name = (callName ?? "").Trim();
        if (line.Length == 0 || name.Length == 0) return line;
        if (line.StartsWith(name, StringComparison.OrdinalIgnoreCase)) return line;
        return name + ", " + char.ToLower(line[0]) + line.Substring(1);
    }

    public sealed class CallNameIntroResult
    {
        public Lesson Lesson { get; init; } = new();
        public CallNameProfilePatch? Patch { get; init; }
        public string FollowUp { get; init; } = "";
    }

    static (bool Woke, string Body) WakeBody(string? text)
    {
        var heard = Regex.Replace(Norm(text), @"\bdu{2,}de\b", "dude");
        var woke = Regex.IsMatch(heard, @"\b(dood|doud|dude)\b");
        var body = Regex.Replace(WakeRegex.Replace(heard, " "), @"\s+", " ").Trim();
        return (woke, body);
    }

    /// <summary>First wake asks for a name. A name or a request in that same phrase is kept.</summary>
    public static CallNameIntroResult? TryCallNameIntro(CallNameProfile profile, string? text, string host)
    {
        var resolvedHost = host == "illustrator" ? "illustrator" : "rhino";
        var wb = WakeBody(text);

        if (!string.IsNullOrWhiteSpace(profile.CallName))
        {
            if (!wb.Woke) return null;
            var rename = Regex.Match(wb.Body, @"^(?:my name is|call me|i am|im|i m|this is)\s+(.+)$");
            if (!rename.Success) return null;
            var next = SanitizeCallName(rename.Groups[1].Value);
            if (next.Length == 0)
            {
                return new CallNameIntroResult
                {
                    Lesson = new Lesson
                    {
                        Heard = true, Reason = "intro", Action = "intro", Host = resolvedHost, Id = "intro",
                        Speak = "I did not catch that. What may I call you?", ExecutesGeometry = false,
                    },
                };
            }
            return new CallNameIntroResult
            {
                Lesson = new Lesson
                {
                    Heard = true, Reason = "intro", Action = "intro-done", Host = resolvedHost, Id = "intro-rename",
                    Speak = "Okay, I will call you " + next + ".", ExecutesGeometry = false,
                },
                Patch = new CallNameProfilePatch { CallName = next, AwaitingCallName = false, PendingUtterance = "" },
            };
        }

        if (profile.AwaitingCallName)
        {
            if (wb.Woke && wb.Body.Length == 0) return AskForName(resolvedHost, profile.PendingUtterance ?? "");
            if (wb.Woke && LooksLikeRequest(wb.Body)) return AskForName(resolvedHost, (text ?? "").Trim());
            if (!wb.Woke && LooksLikeRequest(Norm(text))) return AskForName(resolvedHost, "hey dood " + Norm(text));
            var heardName = SanitizeCallName(text);
            if (heardName.Length == 0)
            {
                return new CallNameIntroResult
                {
                    Lesson = new Lesson
                    {
                        Heard = true, Reason = "intro", Action = "intro", Host = resolvedHost, Id = "intro",
                        Speak = "I did not catch that. What may I call you?", ExecutesGeometry = false,
                    },
                    Patch = new CallNameProfilePatch { AwaitingCallName = true, PendingUtterance = profile.PendingUtterance ?? "" },
                };
            }
            return SavedName(resolvedHost, heardName, profile.PendingUtterance ?? "");
        }

        if (!wb.Woke) return null;
        var lead = Regex.Match(wb.Body, @"^(?:my name is|call me|i am|im|i m|this is)\s+([a-z][a-z '\-]{0,40})(?:\s+(.*))?$");
        if (lead.Success)
        {
            var led = SanitizeCallName(lead.Groups[1].Value);
            var rest = lead.Groups[2].Value.Trim();
            if (led.Length > 0)
            {
                var follow = rest.Length > 0 && LooksLikeRequest(rest) ? "hey dood " + rest : "";
                return SavedName(resolvedHost, led, follow);
            }
        }
        if (wb.Body.Length == 0) return AskForName(resolvedHost, "");
        if (LooksLikeRequest(wb.Body)) return AskForName(resolvedHost, (text ?? "").Trim());
        var glued = SanitizeCallName(wb.Body);
        if (glued.Length > 0 && string.Equals(glued, wb.Body, StringComparison.OrdinalIgnoreCase))
            return SavedName(resolvedHost, glued, "");
        return AskForName(resolvedHost, "");
    }

    public static Lesson Coach(string host, string? text)
    {
        var parsed = Parse(text);
        var resolved = host == "illustrator" ? "illustrator" : "rhino";
        if (!parsed.Heard)
        {
            return new Lesson
            {
                Heard = false,
                Reason = parsed.Reason,
                Host = resolved,
                ExecutesGeometry = false,
            };
        }

        if (parsed.Action.Length > 0)
        {
            return new Lesson
            {
                Heard = true,
                Reason = "action",
                Action = parsed.Action,
                Host = resolved,
                Id = parsed.Action,
                Speak = ActionSpeak(parsed.Action),
                ExecutesGeometry = parsed.Action == "land",
            };
        }

        HeyDoodCoach.Lesson lesson;
        var corpus = HeyDoodToolLessons.Match(resolved, parsed.Topic);
        if (corpus is not null)
        {
            lesson = corpus;
            lesson.Reason = parsed.Reason == "do" ? "do" : "corpus";
        }
        else
        {
            lesson = resolved == "illustrator" ? Illustrator(parsed.Topic) : Rhino(parsed.Topic);
            lesson.Reason = parsed.Reason;
        }
        lesson.Heard = true;
        lesson.ExecutesGeometry = false;
        if (parsed.Reason == "do")
            lesson.Speak = "I will show you. I will not change the drawing. " + lesson.Speak;
        return lesson;
    }

    /// <summary>
    /// What Doud remembers about this work, read from the OOO memory layer the host
    /// already holds (vault, sheet, Seals, Moments). Doud keeps no memory of its own.
    /// </summary>
    public sealed class WorkContext
    {
        public string? VaultTitle { get; set; }
        public string? SheetName { get; set; }
        public string? LastSeal { get; set; }
        public int? SealCount { get; set; }
        public int? MomentCount { get; set; }
        public IReadOnlyList<string> RecentMoments { get; set; } = Array.Empty<string>();
        /// <summary>Plain description of the open drawing. No mesh bytes.</summary>
        public string? GeometryNote { get; set; }
        /// <summary>Host guess from history plus the stroke. The teacher must follow it.</summary>
        public string? Doing { get; set; }
        /// <summary>One local how-to line. Not geometry, not speech, not a screenshot.</summary>
        public string? HowTo { get; set; }

        public bool IsConnected =>
            !string.IsNullOrWhiteSpace(VaultTitle) || !string.IsNullOrWhiteSpace(SheetName) || !string.IsNullOrWhiteSpace(LastSeal);
    }

    /// <summary>Mirror of statusSpeak in hey-dood-coach.js.</summary>
    public static string StatusSpeak(WorkContext? context)
    {
        if (context is null)
            return "Not connected yet. Say hey doud, connect, and I will remember this sheet from then on.";
        if (!context.IsConnected)
        {
            var idle = "Not connected yet. Say hey doud, connect, and I will remember this sheet from then on.";
            return string.IsNullOrWhiteSpace(context.GeometryNote) ? idle : idle + " " + context.GeometryNote;
        }
        var parts = new List<string>();
        if (!string.IsNullOrWhiteSpace(context.VaultTitle)) parts.Add("You are in the vault " + context.VaultTitle);
        if (!string.IsNullOrWhiteSpace(context.SheetName))
            parts.Add((parts.Count > 0 ? "on the sheet " : "You are on the sheet ") + context.SheetName);
        var line = string.Join(", ", parts) + ".";
        if (!string.IsNullOrWhiteSpace(context.LastSeal)) line += " Your last Seal is " + context.LastSeal + ".";
        else if (context.SealCount == 0) line += " No Seals yet. Say hey doud, seal, when this moment matters.";
        if (context.MomentCount is > 0)
        {
            var n = context.MomentCount.Value;
            line += " " + n + (n == 1 ? " moment" : " moments") + " since then.";
        }
        if (context.RecentMoments.Count > 0)
            line += " Since then: " + string.Join(", ", context.RecentMoments) + ".";
        if (!string.IsNullOrWhiteSpace(context.GeometryNote)) line += " " + context.GeometryNote;
        return Regex.Replace(line, @"\s+", " ").Trim();
    }

    /// <summary>
    /// View-space stroke. A small mark is a pointer. A loop is a closed idea.
    /// The pointer tool is a pointer even when the drag is longer than 0.08.
    /// Model units are a different space, so this does not claim where it sits on the solid.
    /// </summary>
    public static string ClassifyStroke(IReadOnlyList<SketchPoint>? points, string? tool = null)
    {
        if (points is null || points.Count < 2) return "";
        var which = (tool ?? "").Trim().ToLowerInvariant();
        if (which == "eraser") return "";
        if (which == "pointer") return "pointer";
        double minX = 1, minY = 1, maxX = 0, maxY = 0;
        foreach (var p in points)
        {
            if (p.Nx < minX) minX = p.Nx;
            if (p.Ny < minY) minY = p.Ny;
            if (p.Nx > maxX) maxX = p.Nx;
            if (p.Ny > maxY) maxY = p.Ny;
        }
        var span = Math.Max(maxX - minX, maxY - minY);
        if (span < 0.08) return "pointer";
        var start = points[0];
        var end = points[points.Count - 1];
        var closed = points.Count >= 4
            && Math.Abs(end.Nx - start.Nx) < 0.06
            && Math.Abs(end.Ny - start.Ny) < 0.06;
        return closed ? "closed" : "idea";
    }

    /// <summary>
    /// Strongest mark still on the glass. A closed idea outranks an open idea, which outranks a pointer.
    /// </summary>
    public static string ClassifyTurn(IReadOnlyList<ChromeMark>? marks)
    {
        var best = "";
        var rankBest = 0;
        if (marks is null) return best;
        foreach (var mark in marks)
        {
            var cls = ClassifyStroke(mark.Points, mark.Tool);
            var rank = cls switch { "closed" => 3, "idea" => 2, "pointer" => 1, _ => 0 };
            if (rank > rankBest)
            {
                rankBest = rank;
                best = cls;
            }
        }
        return best;
    }

    /// <summary>
    /// Light streamline. One neighbor average, endpoints stay, so a closed loop still meets.
    /// Nx and Ny are x and y in one space (pixels or normalized view).
    /// </summary>
    public static List<SketchPoint> Streamline(IReadOnlyList<SketchPoint>? points, double amount = 0.45)
    {
        var src = points ?? Array.Empty<SketchPoint>();
        if (amount < 0) amount = 0;
        if (amount > 1) amount = 1;
        var copy = new List<SketchPoint>(src.Count);
        if (src.Count < 3 || amount == 0)
        {
            foreach (var p in src) copy.Add(new SketchPoint { Nx = p.Nx, Ny = p.Ny });
            return copy;
        }
        copy.Add(new SketchPoint { Nx = src[0].Nx, Ny = src[0].Ny });
        for (var i = 1; i < src.Count - 1; i++)
        {
            var ax = (src[i - 1].Nx + src[i].Nx + src[i + 1].Nx) / 3.0;
            var ay = (src[i - 1].Ny + src[i].Ny + src[i + 1].Ny) / 3.0;
            copy.Add(new SketchPoint
            {
                Nx = src[i].Nx + (ax - src[i].Nx) * amount,
                Ny = src[i].Ny + (ay - src[i].Ny) * amount,
            });
        }
        var last = src[src.Count - 1];
        copy.Add(new SketchPoint { Nx = last.Nx, Ny = last.Ny });
        return copy;
    }

    /// <summary>
    /// Rub out user chrome ink. The suggestion stroke is not an input, so it cannot be deleted.
    /// Radius uses the same units as the points. A hit can split one stroke into two.
    /// </summary>
    public static List<ChromeMark> EraseStrokes(IReadOnlyList<ChromeMark>? strokes, IReadOnlyList<SketchPoint>? eraser, double radius)
    {
        var src = strokes ?? Array.Empty<ChromeMark>();
        if (eraser is null || eraser.Count == 0 || radius <= 0)
            return CopyMarks(src);
        var result = new List<ChromeMark>();
        foreach (var stroke in src)
        {
            var pts = stroke.Points ?? new List<SketchPoint>();
            var kill = new bool[pts.Count];
            for (var i = 0; i < pts.Count; i++)
            {
                if (NearPoint(pts[i], eraser, radius)) kill[i] = true;
            }
            for (var i = 0; i < pts.Count - 1; i++)
            {
                if (!SegmentHit(pts[i], pts[i + 1], eraser, radius)) continue;
                kill[i] = true;
                kill[i + 1] = true;
            }
            var run = new List<SketchPoint>();
            void Flush()
            {
                if (run.Count >= 2)
                {
                    result.Add(new ChromeMark
                    {
                        Points = run,
                        Tool = string.IsNullOrWhiteSpace(stroke.Tool) ? "pen" : stroke.Tool,
                        Width = stroke.Width,
                    });
                }
                run = new List<SketchPoint>();
            }
            for (var i = 0; i < pts.Count; i++)
            {
                if (kill[i]) Flush();
                else run.Add(new SketchPoint { Nx = pts[i].Nx, Ny = pts[i].Ny });
            }
            Flush();
        }
        return result;
    }

    private static List<ChromeMark> CopyMarks(IReadOnlyList<ChromeMark> src)
    {
        var copy = new List<ChromeMark>(src.Count);
        foreach (var stroke in src)
        {
            var pts = new List<SketchPoint>();
            if (stroke.Points is not null)
            {
                foreach (var p in stroke.Points) pts.Add(new SketchPoint { Nx = p.Nx, Ny = p.Ny });
            }
            copy.Add(new ChromeMark { Points = pts, Tool = stroke.Tool, Width = stroke.Width });
        }
        return copy;
    }

    private static bool NearPoint(SketchPoint point, IReadOnlyList<SketchPoint> eraser, double radius)
    {
        var r2 = radius * radius;
        foreach (var sample in eraser)
        {
            var dx = point.Nx - sample.Nx;
            var dy = point.Ny - sample.Ny;
            if (dx * dx + dy * dy <= r2) return true;
        }
        return false;
    }

    private static bool SegmentHit(SketchPoint a, SketchPoint b, IReadOnlyList<SketchPoint> eraser, double radius)
    {
        foreach (var sample in eraser)
        {
            if (DistanceToSegment(sample, a, b) <= radius) return true;
        }
        return false;
    }

    private static double DistanceToSegment(SketchPoint point, SketchPoint a, SketchPoint b)
    {
        var dx = b.Nx - a.Nx;
        var dy = b.Ny - a.Ny;
        var len2 = dx * dx + dy * dy;
        if (len2 < 1e-12)
        {
            var ex = point.Nx - a.Nx;
            var ey = point.Ny - a.Ny;
            return Math.Sqrt(ex * ex + ey * ey);
        }
        var t = ((point.Nx - a.Nx) * dx + (point.Ny - a.Ny) * dy) / len2;
        if (t < 0) t = 0;
        if (t > 1) t = 1;
        var qx = a.Nx + t * dx;
        var qy = a.Ny + t * dy;
        var ox = point.Nx - qx;
        var oy = point.Ny - qy;
        return Math.Sqrt(ox * ox + oy * oy);
    }

    /// <summary>
    /// One sentence from Seal history and the stroke. Honest when the host cannot tell.
    /// </summary>
    public static string GuessDoing(string? geometry, IReadOnlyList<string>? moments, string? seal, string? stroke)
    {
        var labels = (moments ?? Array.Empty<string>()).Where(s => !string.IsNullOrWhiteSpace(s)).Take(8).ToList();
        var history = labels.Count == 0 ? "" : string.Join(", ", labels);
        var since = string.IsNullOrWhiteSpace(seal) ? "Since you started" : "Since " + seal.Trim();
        var empty = !string.IsNullOrWhiteSpace(geometry)
            && (geometry.IndexOf("canvas is empty", StringComparison.OrdinalIgnoreCase) >= 0
                || geometry.IndexOf("artboard is empty", StringComparison.OrdinalIgnoreCase) >= 0);
        var selected = !string.IsNullOrWhiteSpace(geometry)
            && geometry.IndexOf("Selected:", StringComparison.OrdinalIgnoreCase) >= 0;
        if (stroke == "pointer" && selected)
            return "You may be pointing at the selection, not drawing a new form.";
        if (stroke == "pointer")
            return "You may be pointing at one part of the view, not proposing a new form.";
        var shape = stroke == "closed" ? "a closed idea" : "an open idea";
        if ((stroke == "idea" || stroke == "closed") && history.Length > 0)
            return since + ": " + history + ". The stroke is " + shape + " on that work.";
        if (stroke == "idea" || stroke == "closed")
        {
            if (empty) return "The canvas is empty, so this sketch may be a new idea.";
            return "The stroke is an idea on the current geometry. I do not know which change you mean yet.";
        }
        if (history.Length > 0)
            return since + ": " + history + ". There is no sketch yet.";
        return "I can see the file, and I do not know which change you mean yet.";
    }

    /// <summary>In-turn yes or no while a suggestion is up. No wake required.</summary>
    public static string IdeaReply(string? text)
    {
        var heard = Norm(text);
        heard = Regex.Replace(WakeRegex.Replace(heard, " "), @"\s+", " ").Trim();
        if (Regex.IsMatch(heard, @"^(yes|yeah|yep|do that|go ahead|make it|do it)$")) return "accept";
        if (Regex.IsMatch(heard, @"^(no|nope|not that|try again|different)$")) return "reject";
        return "";
    }

    /// <summary>How many times one how-to can be noted. The journal stores one command, not a history.</summary>
    public const int HowToCountCap = 8;

    /// <summary>Cap for the one line fed to the teacher. No speech, no screenshot.</summary>
    public const int HowToLineMax = 120;

    public const int HowToCommandMax = 40;

    /// <summary>
    /// Local experience note: last how-to command, the reply, and a count.
    /// Not SealStore, not mesh, not a screenshot, not raw speech.
    /// </summary>
    public sealed class HowToNote
    {
        public string Command { get; set; } = "";
        public string Id { get; set; } = "";
        public int Step { get; set; }
        public string Outcome { get; set; } = "";
        public int Count { get; set; }
    }

    /// <summary>One shown step plus the updated local note.</summary>
    public sealed class HowToTurn
    {
        public Lesson Lesson { get; set; } = new();
        public HowToNote Note { get; set; } = new();
        public string Line { get; set; } = "";
    }

    /// <summary>
    /// yes, done, again, or wrong when that is the whole reply.
    /// A tool question such as "how do I extrude" is not a reply.
    /// </summary>
    public static string HowToReply(string? text)
    {
        var heard = Regex.Replace(WakeRegex.Replace(Norm(text), " "), @"\s+", " ").Trim();
        if (Regex.IsMatch(heard, @"^(yes|yep|yeah|got it|okay|ok)$")) return "yes";
        if (Regex.IsMatch(heard, @"^(done|finished|all done|that is it|thats it)$")) return "done";
        if (Regex.IsMatch(heard, @"^(again|once more|show again|next step)$")) return "again";
        if (Regex.IsMatch(heard, @"^(wrong|not that|incorrect|that is wrong|thats wrong)$")) return "wrong";
        return "";
    }

    public static HowToNote ReadHowTo(string? json)
    {
        var note = new HowToNote();
        if (string.IsNullOrWhiteSpace(json)) return note;
        try
        {
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object) return note;
            if (root.TryGetProperty("command", out var command)) note.Command = CapText(command.GetString(), HowToCommandMax);
            if (root.TryGetProperty("id", out var id)) note.Id = CapText(id.GetString(), 64);
            if (root.TryGetProperty("step", out var step) && step.TryGetInt32(out var n))
                note.Step = n < 0 ? 0 : Math.Min(n, 12);
            if (root.TryGetProperty("outcome", out var outcomeEl))
            {
                var outcome = (outcomeEl.GetString() ?? "").Trim().ToLowerInvariant();
                note.Outcome = outcome is "yes" or "done" or "again" or "wrong" ? outcome : "";
            }
            if (root.TryGetProperty("count", out var countEl) && countEl.TryGetInt32(out var count))
                note.Count = count < 0 ? 0 : Math.Min(count, HowToCountCap);
        }
        catch
        {
            return new HowToNote();
        }
        return note;
    }

    public static string WriteHowTo(HowToNote? note)
    {
        var safe = note ?? new HowToNote();
        var outcome = safe.Outcome is "yes" or "done" or "again" or "wrong" ? safe.Outcome : "";
        var payload = new
        {
            command = CapText(safe.Command, HowToCommandMax),
            id = CapText(safe.Id, 64),
            step = safe.Step < 0 ? 0 : Math.Min(safe.Step, 12),
            outcome,
            count = safe.Count < 0 ? 0 : Math.Min(safe.Count, HowToCountCap),
        };
        return JsonSerializer.Serialize(payload);
    }

    /// <summary>One short teacher line. Example: Last how-to: ExtrudeCrv, they asked again.</summary>
    public static string HowToLine(HowToNote? note)
    {
        if (note is null || string.IsNullOrWhiteSpace(note.Command)) return "";
        var tail = note.Outcome switch
        {
            "again" => "they asked again",
            "wrong" => "they said wrong",
            "done" => "they said done",
            "yes" => "they said yes",
            _ => "step " + (note.Step + 1),
        };
        var line = "Last how-to: " + CapText(note.Command, HowToCommandMax) + ", " + tail;
        return line.Length > HowToLineMax ? line.Substring(0, HowToLineMax).Trim() : line;
    }

    /// <summary>
    /// Show one current step and an optional next line. Asking the same command again
    /// moves forward. On the last step, again repeats that step and says so.
    /// Wrong stays on the same step. The pointer is the lesson mark. Geometry stays off.
    /// </summary>
    public static HowToTurn PresentHowTo(Lesson? full, HowToNote? prior, string? utterance)
    {
        var lesson = full ?? new Lesson();
        var steps = new List<string>();
        if (lesson.Steps is not null)
        {
            foreach (var step in lesson.Steps)
            {
                var clean = Regex.Replace(step ?? "", @"\s+", " ").Trim();
                if (clean.Length > 0) steps.Add(clean);
            }
        }
        if (steps.Count == 0 && !string.IsNullOrWhiteSpace(lesson.Speak))
            steps.Add(Regex.Replace(lesson.Speak, @"\s+", " ").Trim());

        var reply = HowToReply(utterance);
        var note = prior ?? new HowToNote();
        var same = note.Id.Length > 0 && string.Equals(note.Id, lesson.Id, StringComparison.Ordinal);
        var index = 0;
        var outcome = "";
        var repeat = false;
        if (same && steps.Count > 0)
        {
            var current = ClampStep(note.Step, steps.Count);
            if (reply == "wrong")
            {
                index = current;
                outcome = "wrong";
                repeat = true;
            }
            else if (reply == "again" || reply.Length == 0 || reply == "yes" || reply == "done")
            {
                outcome = reply.Length == 0 ? "again" : reply;
                if (current + 1 < steps.Count) index = current + 1;
                else
                {
                    index = current;
                    repeat = true;
                }
            }
        }

        if (steps.Count > 0 && index >= steps.Count) index = steps.Count - 1;
        if (index < 0) index = 0;
        var command = HowToCommand(lesson, note);
        var count = same ? Math.Min(HowToCountCap, Math.Max(0, note.Count) + 1) : 1;
        var updated = new HowToNote
        {
            Command = command,
            Id = string.IsNullOrWhiteSpace(lesson.Id) ? note.Id : lesson.Id,
            Step = index,
            Outcome = outcome,
            Count = count < 1 ? 1 : count,
        };
        var stepText = steps.Count > 0 ? steps[index] : "";
        var more = index + 1 < steps.Count;
        var nextLine = more ? steps[index + 1] : "";
        string speak;
        if (repeat && !more)
            speak = "Same step. " + stepText + " That is the last step.";
        else if (repeat)
            speak = "Same step. " + stepText + " There is a next step.";
        else if (more)
            speak = stepText + " There is a next step.";
        else
            speak = stepText;
        if (lesson.Reason == "do")
            speak = "I will show you. I will not change the drawing. " + speak;
        speak = Regex.Replace(speak, @"\s+", " ").Trim();
        return new HowToTurn
        {
            Lesson = new Lesson
            {
                Heard = true,
                Reason = string.IsNullOrWhiteSpace(lesson.Reason) ? "corpus" : lesson.Reason,
                Host = string.IsNullOrWhiteSpace(lesson.Host) ? "rhino" : lesson.Host,
                Id = lesson.Id,
                Speak = speak,
                Steps = stepText.Length == 0 ? Array.Empty<string>() : new[] { stepText },
                Next = nextLine,
                Command = command,
                Draw = lesson.Draw,
                Job = "next",
                ExecutesGeometry = false,
            },
            Note = updated,
            Line = HowToLine(updated),
        };
    }

    static int ClampStep(int step, int count)
    {
        if (count <= 0) return 0;
        if (step < 0) return 0;
        if (step >= count) return count - 1;
        return step;
    }

    static string HowToCommand(Lesson lesson, HowToNote prior)
    {
        var raw = lesson.Command;
        if (string.IsNullOrWhiteSpace(raw)) raw = lesson.Draw?.Label ?? "";
        if (string.IsNullOrWhiteSpace(raw) || raw == "Command line" || raw == "Here")
            raw = prior.Command;
        if (string.IsNullOrWhiteSpace(raw)) raw = lesson.Id;
        return CapText(raw, HowToCommandMax);
    }

    static string CapText(string? value, int max)
    {
        var text = Regex.Replace(value ?? "", @"\s+", " ").Trim();
        if (text.Length > max) text = text.Substring(0, max).Trim();
        return text;
    }

    public static string ResolveJob(string? modelJob, string? strokeClass, string? utterance)
    {
        var heard = Norm(utterance);
        var figuring = strokeClass == "idea" || strokeClass == "closed"
            || Regex.IsMatch(heard, @"\b(stuck|what if|not sure|figure)\b");
        if (figuring) return "stuck";
        if (strokeClass == "pointer") return "make";
        if (modelJob == "stuck" || modelJob == "make" || modelJob == "next") return modelJob;
        return "next";
    }

    public static string SpeakWithGuess(string speak, string? doing, string job)
    {
        var line = Regex.Replace(speak ?? "", @"\s+", " ").Trim();
        var guess = Regex.Replace(doing ?? "", @"\s+", " ").Trim();
        if (job != "stuck" || guess.Length == 0) return line;
        var head = guess.Length < 16 ? guess : guess.Substring(0, 16);
        if (line.StartsWith(head, StringComparison.OrdinalIgnoreCase)) return line;
        return (guess + " " + line).Trim();
    }

    public static Lesson HandoffLesson(string host)
    {
        var illustrator = host == "illustrator";
        return new Lesson
        {
            Heard = true,
            Reason = "idea",
            Host = illustrator ? "illustrator" : "rhino",
            Id = "handoff",
            Job = "make",
            Speak = "Draw that idea yourself. I am pointing at the tool. The sketch stays off the file.",
            Steps = illustrator
                ? new[] { "Pick the tool that matches the idea.", "Draw it on the artboard." }
                : new[] { "Click the command line.", "Run the command that matches the idea." },
            Draw = new Mark
            {
                Kind = "arrow",
                Nx = 0.5,
                Ny = illustrator ? 0.5 : 0.92,
                Label = illustrator ? "Toolbar" : "Command line",
            },
            ExecutesGeometry = false,
        };
    }

    static string ParseJob(JsonElement root)
    {
        if (!root.TryGetProperty("job", out var jobEl)) return "next";
        var job = (jobEl.GetString() ?? "").Trim().ToLowerInvariant();
        if (job == "stuck" || job == "make" || job == "next") return job;
        return "next";
    }

    public static string ActionSpeak(string action) => action switch
    {
        "status" => "",
        "my-turn" => "Your turn. Sketch on the glass, then call me. I will sketch a suggestion back. Nothing enters the file until you draw it.",
        "your-turn" => "My turn. Call me and I will look, then sketch a suggestion. The ink stays off the file.",
        "connect" => "Connecting this sheet to a vault. Same Connect as the button.",
        "disconnect" => "Disconnecting. Your drawing stays as it is.",
        "seal" => "Sealing this moment. It names the tip. The drawing stays put.",
        "land" => "Landing the moment you are looking at. This is the only step that rewrites Working.",
        "panel" => "Opening Doud.",
        "version" => "Reading the Doud version.",
        _ => "",
    };

    private readonly struct Parsed
    {
        public Parsed(bool heard, string reason, string topic, string action = "")
        {
            Heard = heard;
            Reason = reason;
            Topic = topic;
            Action = action;
        }

        public bool Heard { get; }
        public string Reason { get; }
        public string Topic { get; }
        public string Action { get; }
    }

    private static readonly Regex WakeRegex = new(@"\b(?:hey\s+)?(?:damn\s+)?(?:dood|doud|du+de)\b", RegexOptions.Compiled);

    private static Parsed Parse(string? text)
    {
        var heard = Regex.Replace(Norm(text), @"\bdu{2,}de\b", "dude");
        if (heard.Length == 0) return new Parsed(false, "empty", "");
        if (!Regex.IsMatch(heard, @"\b(dood|doud|dude)\b")) return new Parsed(false, "no-wake", "");
        var body = Regex.Replace(WakeRegex.Replace(heard, " "), @"\s+", " ").Trim();
        var action = TurnAction(body);
        if (action.Length == 0) action = StatusAction(body);
        if (action.Length == 0) action = CommandAction(body);
        var doThis = body.Contains("do this");
        var show = Regex.IsMatch(body, @"\b(show me|how do i|how to|help me|i m stuck|im stuck|stuck)\b");
        var topic = Regex.Replace(body, @"\b(show me how to|show me|how do i|how to|help me|please|do this)\b", " ");
        topic = Regex.Replace(topic, @"\s+", " ").Trim();
        var reason = action.Length > 0 ? "action" : (doThis && !show ? "do" : "show");
        return new Parsed(true, reason, topic, action);
    }

    private static string StatusAction(string body) =>
        Regex.IsMatch(body, @"\b(where am i|what am i (making|working on|doing)|what (is|s) this (vault|sheet|file)|which (vault|sheet)|what did i seal|last seal|catch me up|remind me)\b")
            ? "status"
            : "";

    private static string TurnAction(string body)
    {
        if (Regex.IsMatch(body, @"\bmy turn\b")) return "my-turn";
        if (Regex.IsMatch(body, @"\byour turn\b")) return "your-turn";
        return "";
    }

    /// <summary>Named commands only. Seal never Lands. Land needs the word land.</summary>
    private static string CommandAction(string body)
    {
        var b = Regex.Replace(body, @"\b(please|now|this|the|a)\b", " ");
        b = Regex.Replace(b, @"\s+", " ").Trim();
        if (Regex.IsMatch(b, @"^(connect|reconnect)$")) return "connect";
        if (b == "disconnect") return "disconnect";
        if (Regex.IsMatch(b, @"^seal( it)?$")) return "seal";
        if (Regex.IsMatch(b, @"^(land|land here|land it)$")) return "land";
        if (Regex.IsMatch(b, @"^(open( up)?( panel)?|open dood|open doud|panel)$")) return "panel";
        if (Regex.IsMatch(b, @"^(version|what version)$")) return "version";
        return "";
    }

    private static string Norm(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return "";
        var lower = text.ToLowerInvariant();
        lower = Regex.Replace(lower, @"[^a-z0-9\s]", " ");
        return Regex.Replace(lower, @"\s+", " ").Trim();
    }

    private static Lesson Rhino(string topic)
    {
        if (Regex.IsMatch(topic, @"\bextrude\b"))
        {
            return Make(
                "rhino",
                "extrude",
                "Type ExtrudeCrv in the command line, select the curve, then set the distance. I will not run it for you.",
                new[]
                {
                    "Click the command line at the bottom.",
                    "Type ExtrudeCrv and press Enter.",
                    "Select the curve, set BothSides or a distance, and press Enter.",
                },
                "arrow", 0.5, 0.92, "Command line");
        }
        if (Regex.IsMatch(topic, @"\b(boolean|union|difference)\b"))
        {
            return Make(
                "rhino",
                "boolean",
                "BooleanUnion or BooleanDifference starts from the command line. Your solids stay put until you run it.",
                new[]
                {
                    "Click the command line.",
                    "Type BooleanUnion or BooleanDifference.",
                    "Select the solids Rhino asks for, then Enter.",
                },
                "arrow", 0.5, 0.92, "Command line");
        }
        if (Regex.IsMatch(topic, @"\b(scale|gumball|move|rotate)\b"))
        {
            return Make(
                "rhino",
                "transform",
                "Turn on Gumball, or type Move, Rotate, or Scale. I only point. The model does not change.",
                new[]
                {
                    "Look at the status bar for Gumball.",
                    "Or type Move, Rotate, or Scale in the command line.",
                    "Pick objects, then the base point.",
                },
                "circle", 0.42, 0.96, "Gumball");
        }
        if (Regex.IsMatch(topic, @"\b(trim|split)\b"))
        {
            return Make(
                "rhino",
                "trim",
                "Type Trim, select the cutting object, then the part to remove.",
                new[]
                {
                    "Command line: Trim.",
                    "Select the cutter and press Enter.",
                    "Click the piece you want gone.",
                },
                "arrow", 0.5, 0.92, "Command line");
        }
        if (Regex.IsMatch(topic, @"\b(sketch|draw|line|polyline|curve|spline|control\s*points?|controlpoint|interp|freeform|pencil)\b"))
        {
            if (Regex.IsMatch(topic, @"\b(control\s*points?|controlpoint|edit\s*points?|fair)\b"))
            {
                return Make(
                    "rhino",
                    "sketch-cp",
                    "Select your curve, then use EditControlPoints or turn on control points from the status bar. Drag one point to shape the form. I will not move anything.",
                    new[]
                    {
                        "Select the curve you sketched.",
                        "Command line: EditControlPoints, or click Control points on the status bar.",
                        "Drag a control point. Press Enter when the silhouette reads right.",
                    },
                    "circle", 0.42, 0.96, "Control points");
            }
            if (Regex.IsMatch(topic, @"\b(line|straight)\b"))
            {
                return Make(
                    "rhino",
                    "sketch-line",
                    "Type Line for a straight edge. Click start, then end. Hold Ortho on the status bar if you want square corners.",
                    new[]
                    {
                        "Command line: Line.",
                        "Click the first corner of your profile.",
                        "Click the next point. Enter to finish the chain.",
                    },
                    "arrow", 0.5, 0.92, "Command line");
            }
            if (Regex.IsMatch(topic, @"\b(polyline)\b"))
            {
                return Make(
                    "rhino",
                    "sketch-polyline",
                    "Polyline is good for a product outline with straight segments. Type Polyline, click corners, Enter to close.",
                    new[]
                    {
                        "Command line: Polyline.",
                        "Click each corner of your outline.",
                        "Type C and Enter to close, or Enter to stop open.",
                    },
                    "arrow", 0.5, 0.92, "Command line");
            }
            return Make(
                "rhino",
                "sketch-curve",
                "For a smooth physical form, type InterpCrv and click points along your silhouette. Fewer points make a cleaner curve. Seal when the outline reads well.",
                new[]
                {
                    "Command line: InterpCrv.",
                    "Click along the profile you want, left to right or bottom to top.",
                    "Enter when done. Say hey doud, seal, when this sketch is the moment you want.",
                },
                "arrow", 0.5, 0.92, "Command line");
        }
        if (Regex.IsMatch(topic, @"\bseal\b"))
        {
            return Make(
                "rhino",
                "seal",
                "Seal is the button in the Doud panel. It names this moment and does not move your geometry.",
                new[]
                {
                    "Open the Doud panel.",
                    "Press Seal.",
                    "The canvas stays as it is.",
                },
                "circle", 0.9, 0.5, "Doud panel");
        }
        if (Regex.IsMatch(topic, @"\bland\b"))
        {
            return Make(
                "rhino",
                "land",
                "Land is the only way to make a past moment your Working geometry. Use the Land button, not Seal.",
                new[]
                {
                    "Click a Seal or moment in Doud.",
                    "When you are looking at the past, press Land.",
                    "Seal never Lands.",
                },
                "circle", 0.9, 0.55, "Land");
        }
        var stuck = topic.Length == 0
            ? "Say what you are stuck on, like sketch a line, extrude, boolean, or seal."
            : "I can point you at the command line. Type the Rhino command there. I will not change the model.";
        return Make(
            "rhino",
            "stuck",
            stuck,
            new[]
            {
                "Click the command line at the bottom of Rhino.",
                "Type the command name and press Enter.",
                "Follow the prompts in that same line.",
            },
            "arrow", 0.5, 0.92, "Command line");
    }

    private static Lesson Illustrator(string topic)
    {
        if (Regex.IsMatch(topic, @"\b(sketch|draw|line|curve|pencil|anchor|bezier|handle)\b") && !Regex.IsMatch(topic, @"\bpen\b"))
        {
            if (Regex.IsMatch(topic, @"\b(pencil|sketch)\b"))
            {
                return Make(
                    "illustrator",
                    "sketch-pencil",
                    "The Pencil tool draws freehand paths. On the left toolbar, press and hold the Pen icon to pick Pencil, then sketch lightly on the artboard.",
                    new[]
                    {
                        "Left toolbar: hold Pen, choose Pencil.",
                        "Drag on the artboard to sketch the form.",
                        "Switch to the Direct Selection tool to clean up points if needed.",
                    },
                    "arrow", 0.04, 0.28, "Pencil tool");
            }
            if (Regex.IsMatch(topic, @"\b(line|straight)\b"))
            {
                return Make(
                    "illustrator",
                    "sketch-line",
                    "The Line Segment tool makes straight edges. Hold the Rectangle tool icon to find it, then click start and end on the artboard.",
                    new[]
                    {
                        "Left toolbar: Line Segment tool.",
                        "Click the first point of your edge.",
                        "Click the second point. Shift keeps it horizontal or vertical.",
                    },
                    "arrow", 0.04, 0.32, "Line tool");
            }
            if (Regex.IsMatch(topic, @"\b(curve|bezier|handle|anchor)\b"))
            {
                return Make(
                    "illustrator",
                    "sketch-curve",
                    "Use the Pen tool: click for corners, click and drag for smooth curves. Handles control how the curve leaves each point.",
                    new[]
                    {
                        "Left toolbar: Pen tool.",
                        "Click and drag to set a curved anchor with handles.",
                        "Use the Direct Selection tool to move anchors or handles without redrawing.",
                    },
                    "arrow", 0.04, 0.28, "Pen tool");
            }
            return Make(
                "illustrator",
                "sketch-draw",
                "Start with the Pen or Pencil on the left toolbar. Block in the outer silhouette first, then refine curves. Seal in Doud when the outline reads well.",
                new[]
                {
                    "Pick Pen for precise points or Pencil for quick strokes.",
                    "Draw the outer shape before details.",
                    "Say hey doud, seal, when this sketch is the moment you want.",
                },
                "arrow", 0.04, 0.28, "Toolbar");
        }
        if (Regex.IsMatch(topic, @"\bpen\b"))
        {
            return Make(
                "illustrator",
                "pen",
                "The Pen tool is on the left toolbar. Click for corners, click and drag for curves. Close the path by clicking the first point.",
                new[]
                {
                    "Left toolbar: Pen tool.",
                    "Click to place anchor points. Drag on a point for curve handles.",
                    "Click the first point again to close the path.",
                },
                "arrow", 0.04, 0.28, "Pen tool");
        }
        if (Regex.IsMatch(topic, @"\b(type|text)\b"))
        {
            return Make(
                "illustrator",
                "type",
                "The Type tool is on the left toolbar. Click it, then click the artboard and type.",
                new[]
                {
                    "Left toolbar: Type tool.",
                    "Click the artboard.",
                    "Type, then select the tool again when you are done.",
                },
                "arrow", 0.04, 0.36, "Type tool");
        }
        if (Regex.IsMatch(topic, @"\b(pathfinder|unite|minus)\b"))
        {
            return Make(
                "illustrator",
                "pathfinder",
                "Open Window, then Pathfinder. Select two shapes, then Unite or Minus Front.",
                new[]
                {
                    "Window menu, Pathfinder.",
                    "Select the shapes.",
                    "Click Unite or Minus Front. I will not click it.",
                },
                "arrow", 0.2, 0.04, "Window menu");
        }
        if (Regex.IsMatch(topic, @"\bseal\b"))
        {
            return Make(
                "illustrator",
                "seal",
                "Seal is in this Doud panel. It records the moment and leaves the artboard alone.",
                new[]
                {
                    "Stay in the Doud panel.",
                    "Press Seal.",
                    "Your paths stay where they are.",
                },
                "circle", 0.5, 0.92, "Seal");
        }
        var stuck = topic.Length == 0
            ? "Say what you are stuck on, like sketch a line, the pen, type, or pathfinder."
            : "Hover the left toolbar. The tool name shows under the cursor. I will not edit the file.";
        return Make(
            "illustrator",
            "stuck",
            stuck,
            new[]
            {
                "Look at the left toolbar.",
                "Hover a tool to read its name.",
                "Click that tool, then the artboard.",
            },
            "arrow", 0.04, 0.4, "Toolbar");
    }

    private static Lesson Make(
        string host,
        string id,
        string speak,
        string[] steps,
        string kind,
        double nx,
        double ny,
        string label)
    {
        return new Lesson
        {
            Host = host,
            Id = id,
            Speak = speak,
            Steps = steps,
            ExecutesGeometry = false,
            Draw = new Mark { Kind = kind, Nx = nx, Ny = ny, Label = label },
        };
    }
}
