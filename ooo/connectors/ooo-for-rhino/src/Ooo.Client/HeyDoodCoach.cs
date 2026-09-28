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
        public Mark? Draw { get; set; }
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
                Draw = mark,
                ExecutesGeometry = false,
            };
        }
        catch
        {
            return null;
        }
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
            line += " " + n + (n == 1 ? " moment" : " moments") + " since then";
            if (context.RecentMoments.Count > 0) line += ", last one: " + context.RecentMoments[context.RecentMoments.Count - 1];
            line += ".";
        }
        if (!string.IsNullOrWhiteSpace(context.GeometryNote)) line += " " + context.GeometryNote;
        return Regex.Replace(line, @"\s+", " ").Trim();
    }

    public static string ActionSpeak(string action) => action switch
    {
        "status" => "",
        "my-turn" => "Your turn. Take the dude mouse. I will watch the app you are in and point when you call me.",
        "your-turn" => "My turn. Dude mouse away. Call me and I will look once.",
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
