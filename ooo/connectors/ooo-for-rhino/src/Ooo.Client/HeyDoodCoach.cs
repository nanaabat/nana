using System;
using System.Collections.Generic;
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

        var lesson = resolved == "illustrator" ? Illustrator(parsed.Topic) : Rhino(parsed.Topic);
        lesson.Heard = true;
        lesson.Reason = parsed.Reason;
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

        public bool IsConnected =>
            !string.IsNullOrWhiteSpace(VaultTitle) || !string.IsNullOrWhiteSpace(SheetName) || !string.IsNullOrWhiteSpace(LastSeal);
    }

    /// <summary>Mirror of statusSpeak in hey-dood-coach.js.</summary>
    public static string StatusSpeak(WorkContext? context)
    {
        if (context is null || !context.IsConnected)
            return "Not connected yet. Say hey doud, connect, and I will remember this sheet from then on.";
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
        if (Regex.IsMatch(topic, @"\bseal\b"))
        {
            return Make(
                "rhino",
                "seal",
                "Seal is the button in the Dood panel. It names this moment and does not move your geometry.",
                new[]
                {
                    "Open the Dood panel.",
                    "Press Seal.",
                    "The canvas stays as it is.",
                },
                "circle", 0.9, 0.5, "Dood panel");
        }
        if (Regex.IsMatch(topic, @"\bland\b"))
        {
            return Make(
                "rhino",
                "land",
                "Land is the only way to make a past moment your Working geometry. Use the Land button, not Seal.",
                new[]
                {
                    "Click a Seal or moment in Dood.",
                    "When you are looking at the past, press Land.",
                    "Seal never Lands.",
                },
                "circle", 0.9, 0.55, "Land");
        }
        var stuck = topic.Length == 0
            ? "Say what you are stuck on, like extrude, boolean, or seal."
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
        if (Regex.IsMatch(topic, @"\bpen\b"))
        {
            return Make(
                "illustrator",
                "pen",
                "The Pen tool is on the left toolbar. Click it, then click the artboard to place points.",
                new[]
                {
                    "Left toolbar: Pen tool.",
                    "Click to place anchor points.",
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
                "Seal is in this Dood panel. It records the moment and leaves the artboard alone.",
                new[]
                {
                    "Stay in the Dood panel.",
                    "Press Seal.",
                    "Your paths stay where they are.",
                },
                "circle", 0.5, 0.92, "Seal");
        }
        var stuck = topic.Length == 0
            ? "Say what you are stuck on, like the pen, type, or pathfinder."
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
