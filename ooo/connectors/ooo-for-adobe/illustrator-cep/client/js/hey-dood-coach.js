/**
 * Hey Dood coach (design teacher).
 *
 * Same shape as HeyClicky talk mode: a wake phrase, then a short lesson
 * with a mark to draw. It never runs a host command and never changes
 * canvas geometry. "Do this" means point at the step, not puppet the file.
 *
 * Canonical copy. Illustrator CEP loads client/js/hey-dood-coach.js
 * (keep that file identical). Rhino mirrors the same phrases in
 * Ooo.Client.HeyDoodCoach.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.HeyDoodCoach = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var PROTECTED_VERSION = "1.8.52";

  function norm(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function padNorm(text) {
    var n = norm(text);
    return n ? " " + n + " " : "";
  }

  function loadToolCorpus() {
    try {
      if (typeof require !== "function") return [];
      var fs = require("fs");
      var path = require("path");
      var candidates = [
        path.join(__dirname, "hey-dood-tool-lessons.json"),
        path.join(__dirname, "..", "data", "hey-dood-tool-lessons.json"),
        path.join(__dirname, "..", "..", "..", "shared", "hey-dood-tool-lessons.json"),
      ];
      for (var i = 0; i < candidates.length; i++) {
        if (fs.existsSync(candidates[i])) {
          var parsed = JSON.parse(fs.readFileSync(candidates[i], "utf8"));
          return Array.isArray(parsed.lessons) ? parsed.lessons : [];
        }
      }
    } catch (e) {}
    return [];
  }

  var TOOL_CORPUS = loadToolCorpus();

  function corpusToLesson(entry, host) {
    var mark = null;
    if (entry.mark && typeof entry.mark === "object") {
      mark = {
        kind: entry.mark.kind === "circle" ? "circle" : "arrow",
        nx: clamp01(entry.mark.nx),
        ny: clamp01(entry.mark.ny),
        label: String(entry.mark.label || "Here").replace(/\s+/g, " ").trim().slice(0, 60),
      };
    }
    return {
      host: host,
      id: entry.id,
      speak: entry.speak,
      steps: entry.steps || [],
      mark: mark,
      executes_geometry: false,
    };
  }

  /** Longest keyword win, host filter first. Mirrors HeyDoodToolLessons.cs. */
  function matchToolLesson(host, topic, corpus) {
    corpus = corpus || TOOL_CORPUS;
    var resolved = host === "illustrator" ? "illustrator" : "rhino";
    var text = padNorm(topic);
    if (!text.trim()) return null;
    var best = null;
    var bestScore = 0;
    for (var i = 0; i < corpus.length; i++) {
      var entry = corpus[i];
      if (entry.host !== resolved && entry.host !== "both") continue;
      var keys = entry.keywords || [];
      for (var k = 0; k < keys.length; k++) {
        var kw = padNorm(keys[k]);
        if (!kw.trim()) continue;
        if (text.indexOf(kw) >= 0 && kw.trim().length > bestScore) {
          bestScore = kw.trim().length;
          best = entry;
        }
      }
    }
    return best ? corpusToLesson(best, resolved) : null;
  }

  /**
   * Voice wakes: "hey doud", "doud", "dude", "hey dude". Old spelling "dood" still counts.
   * Stretched "duuuude" and "damn dude" are the same wake.
   * The typed Rhino command Dood still opens the panel. That is a different command.
   */
  var WAKE = /\b(?:hey\s+)?(?:damn\s+)?(?:dood|doud|du+de)\b/g;

  function parseUtterance(text) {
    var heard = norm(text).replace(/\bdu{2,}de\b/g, "dude");
    if (!heard) return { heard: false, reason: "empty", topic: "", action: "" };
    if (!/\b(dood|doud|dude)\b/.test(heard)) return { heard: false, reason: "no-wake", topic: "", action: "" };
    var body = heard.replace(WAKE, " ").replace(/\s+/g, " ").trim();
    var action = turnAction(body) || statusAction(body) || commandAction(body);
    var doThis = /\bdo this\b/.test(body);
    var show = /\b(show me|how do i|how to|help me|i m stuck|im stuck|stuck)\b/.test(body);
    var topic = body
      .replace(/\b(show me how to|show me|how do i|how to|help me|please|do this)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return {
      heard: true,
      reason: action ? "action" : doThis && !show ? "do" : "show",
      topic: topic,
      action: action,
    };
  }

  /** "my turn" gives you the dude mouse. "your turn" hands the pen back to Doud. */
  function turnAction(body) {
    if (/\bmy turn\b/.test(body)) return "my-turn";
    if (/\byour turn\b/.test(body)) return "your-turn";
    return "";
  }

  /**
   * Named commands only. The ask must be the command, not a sentence about it.
   * Seal never Lands. Land needs the word land.
   */
  function commandAction(body) {
    var b = body.replace(/\b(please|now|this|the|a)\b/g, " ").replace(/\s+/g, " ").trim();
    if (/^(connect|reconnect)$/.test(b)) return "connect";
    if (/^disconnect$/.test(b)) return "disconnect";
    if (/^seal( it)?$/.test(b)) return "seal";
    if (/^(land|land here|land it)$/.test(b)) return "land";
    if (/^(open( up)?( panel)?|open dood|open doud|panel)$/.test(b)) return "panel";
    if (/^(version|what version)$/.test(b)) return "version";
    return "";
  }

  /**
   * "where am I" / "what am I making" / "what did I seal": Doud answers from the
   * OOO memory layer the host already holds. No model call. Never invents.
   */
  function statusAction(body) {
    return /\b(where am i|what am i (making|working on|doing)|what (is|s) this (vault|sheet|file)|which (vault|sheet)|what did i seal|last seal|catch me up|remind me)\b/.test(body)
      ? "status"
      : "";
  }

  /**
   * Speak the work context. context = { vault_title, sheet_name, last_seal, seal_count, moment_count, recent_moments }.
   * All optional. Missing everything means not connected.
   */
  function statusSpeak(context) {
    var c = context || {};
    if (!c.vault_title && !c.sheet_name && !c.last_seal) {
      var idle = "Not connected yet. Say hey doud, connect, and I will remember this sheet from then on.";
      return c.geometry_note ? idle + " " + c.geometry_note : idle;
    }
    var parts = [];
    if (c.vault_title) parts.push("You are in the vault " + c.vault_title);
    if (c.sheet_name) parts.push((c.vault_title ? "on the sheet " : "You are on the sheet ") + c.sheet_name);
    var line = parts.join(", ") + ".";
    if (c.last_seal) line += " Your last Seal is " + c.last_seal + ".";
    else if (c.seal_count === 0) line += " No Seals yet. Say hey doud, seal, when this moment matters.";
    if (typeof c.moment_count === "number" && c.moment_count > 0) {
      line += " " + c.moment_count + (c.moment_count === 1 ? " moment" : " moments") + " since then";
      if (c.recent_moments && c.recent_moments.length) line += ", last one: " + c.recent_moments[c.recent_moments.length - 1];
      line += ".";
    }
    if (c.geometry_note) line += " " + c.geometry_note;
    return line.replace(/\s+/g, " ").trim();
  }

  var ACTION_SPEAK = {
    status: "",
    "my-turn": "Your turn. Take the dude mouse. I will watch the app you are in and point when you call me.",
    "your-turn": "My turn. Dude mouse away. Call me and I will look once.",
    connect: "Connecting this sheet to a vault. Same Connect as the button.",
    disconnect: "Disconnecting. Your drawing stays as it is.",
    seal: "Sealing this moment. It names the tip. The drawing stays put.",
    land: "Landing the moment you are looking at. This is the only step that rewrites Working.",
    panel: "Opening Doud.",
    version: "Reading the Doud version.",
  };

  function clamp01(n) {
    var x = Number(n);
    if (!isFinite(x)) return 0.5;
    if (x < 0) return 0;
    if (x > 1) return 1;
    return x;
  }

  /**
   * Our vision route returns JSON. Geometry is always forced off.
   * A bad payload is ignored so the local lesson stays.
   */
  function applyVisionLesson(raw, host) {
    if (!raw || typeof raw !== "object") return null;
    var speak = String(raw.speak || "").replace(/\s+/g, " ").trim().slice(0, 500);
    if (!speak) return null;
    var steps = [];
    if (Array.isArray(raw.steps)) {
      for (var i = 0; i < raw.steps.length && steps.length < 4; i++) {
        var step = String(raw.steps[i] || "").replace(/\s+/g, " ").trim().slice(0, 180);
        if (step) steps.push(step);
      }
    }
    var mark = null;
    if (raw.mark && typeof raw.mark === "object") {
      mark = {
        kind: raw.mark.kind === "circle" ? "circle" : "arrow",
        nx: clamp01(raw.mark.nx),
        ny: clamp01(raw.mark.ny),
        label: String(raw.mark.label || "Here").replace(/\s+/g, " ").trim().slice(0, 60),
      };
    }
    return {
      heard: true,
      reason: "vision",
      host: host === "illustrator" ? "illustrator" : "rhino",
      id: "vision",
      speak: speak,
      steps: steps,
      mark: mark,
      executes_geometry: false,
    };
  }

  function lesson(host, id, speak, steps, mark) {
    return {
      host: host,
      id: id,
      speak: speak,
      steps: steps,
      mark: mark,
      executes_geometry: false,
    };
  }

  function rhino(topic) {
    if (/\b(extrude)\b/.test(topic)) {
      return lesson(
        "rhino",
        "extrude",
        "Type ExtrudeCrv in the command line, select the curve, then set the distance. I will not run it for you.",
        [
          "Click the command line at the bottom.",
          "Type ExtrudeCrv and press Enter.",
          "Select the curve, set BothSides or a distance, and press Enter.",
        ],
        { kind: "arrow", nx: 0.5, ny: 0.92, label: "Command line" },
      );
    }
    if (/\b(boolean|union|difference)\b/.test(topic)) {
      return lesson(
        "rhino",
        "boolean",
        "BooleanUnion or BooleanDifference starts from the command line. Your solids stay put until you run it.",
        [
          "Click the command line.",
          "Type BooleanUnion or BooleanDifference.",
          "Select the solids Rhino asks for, then Enter.",
        ],
        { kind: "arrow", nx: 0.5, ny: 0.92, label: "Command line" },
      );
    }
    if (/\b(scale|gumball|move|rotate)\b/.test(topic)) {
      return lesson(
        "rhino",
        "transform",
        "Turn on Gumball, or type Move, Rotate, or Scale. I only point. The model does not change.",
        [
          "Look at the status bar for Gumball.",
          "Or type Move, Rotate, or Scale in the command line.",
          "Pick objects, then the base point.",
        ],
        { kind: "circle", nx: 0.42, ny: 0.96, label: "Gumball" },
      );
    }
    if (/\b(trim|split)\b/.test(topic)) {
      return lesson(
        "rhino",
        "trim",
        "Type Trim, select the cutting object, then the part to remove.",
        [
          "Command line: Trim.",
          "Select the cutter and press Enter.",
          "Click the piece you want gone.",
        ],
        { kind: "arrow", nx: 0.5, ny: 0.92, label: "Command line" },
      );
    }
    if (/\b(sketch|draw|line|polyline|curve|spline|control\s*points?|controlpoint|interp|freeform|pencil)\b/.test(topic)) {
      if (/\b(control\s*points?|controlpoint|edit\s*points?|fair)\b/.test(topic)) {
        return lesson(
          "rhino",
          "sketch-cp",
          "Select your curve, then use EditControlPoints or turn on control points from the status bar. Drag one point to shape the form. I will not move anything.",
          [
            "Select the curve you sketched.",
            "Command line: EditControlPoints, or click Control points on the status bar.",
            "Drag a control point. Press Enter when the silhouette reads right.",
          ],
          { kind: "circle", nx: 0.42, ny: 0.96, label: "Control points" },
        );
      }
      if (/\b(line|straight)\b/.test(topic)) {
        return lesson(
          "rhino",
          "sketch-line",
          "Type Line for a straight edge. Click start, then end. Hold Ortho on the status bar if you want square corners.",
          [
            "Command line: Line.",
            "Click the first corner of your profile.",
            "Click the next point. Enter to finish the chain.",
          ],
          { kind: "arrow", nx: 0.5, ny: 0.92, label: "Command line" },
        );
      }
      if (/\b(polyline)\b/.test(topic)) {
        return lesson(
          "rhino",
          "sketch-polyline",
          "Polyline is good for a product outline with straight segments. Type Polyline, click corners, Enter to close.",
          [
            "Command line: Polyline.",
            "Click each corner of your outline.",
            "Type C and Enter to close, or Enter to stop open.",
          ],
          { kind: "arrow", nx: 0.5, ny: 0.92, label: "Command line" },
        );
      }
      return lesson(
        "rhino",
        "sketch-curve",
        "For a smooth physical form, type InterpCrv and click points along your silhouette. Fewer points make a cleaner curve. Seal when the outline reads well.",
        [
          "Command line: InterpCrv.",
          "Click along the profile you want, left to right or bottom to top.",
          "Enter when done. Say hey doud, seal, when this sketch is the moment you want.",
        ],
        { kind: "arrow", nx: 0.5, ny: 0.92, label: "Command line" },
      );
    }
    if (/\b(seal)\b/.test(topic)) {
      return lesson(
        "rhino",
        "seal",
        "Seal is the button in the Doud panel. It names this moment and does not move your geometry.",
        [
          "Open the Doud panel.",
          "Press Seal.",
          "The canvas stays as it is.",
        ],
        { kind: "circle", nx: 0.9, ny: 0.5, label: "Doud panel" },
      );
    }
    if (/\b(land)\b/.test(topic)) {
      return lesson(
        "rhino",
        "land",
        "Land is the only way to make a past moment your Working geometry. Use the Land button, not Seal.",
        [
          "Click a Seal or moment in Doud.",
          "When you are looking at the past, press Land.",
          "Seal never Lands.",
        ],
        { kind: "circle", nx: 0.9, ny: 0.55, label: "Land" },
      );
    }
    return lesson(
      "rhino",
      "stuck",
      topic
        ? "I can point you at the command line. Type the Rhino command there. I will not change the model."
        : "Say what you are stuck on, like sketch a line, extrude, boolean, or seal.",
      [
        "Click the command line at the bottom of Rhino.",
        "Type the command name and press Enter.",
        "Follow the prompts in that same line.",
      ],
      { kind: "arrow", nx: 0.5, ny: 0.92, label: "Command line" },
    );
  }

  function illustrator(topic) {
    if (/\b(sketch|draw|line|curve|pencil|anchor|bezier|handle)\b/.test(topic) && !/\bpen\b/.test(topic)) {
      if (/\b(pencil|sketch)\b/.test(topic)) {
        return lesson(
          "illustrator",
          "sketch-pencil",
          "The Pencil tool draws freehand paths. On the left toolbar, press and hold the Pen icon to pick Pencil, then sketch lightly on the artboard.",
          [
            "Left toolbar: hold Pen, choose Pencil.",
            "Drag on the artboard to sketch the form.",
            "Switch to the Direct Selection tool to clean up points if needed.",
          ],
          { kind: "arrow", nx: 0.04, ny: 0.28, label: "Pencil tool" },
        );
      }
      if (/\b(line|straight)\b/.test(topic)) {
        return lesson(
          "illustrator",
          "sketch-line",
          "The Line Segment tool makes straight edges. Hold the Rectangle tool icon to find it, then click start and end on the artboard.",
          [
            "Left toolbar: Line Segment tool.",
            "Click the first point of your edge.",
            "Click the second point. Shift keeps it horizontal or vertical.",
          ],
          { kind: "arrow", nx: 0.04, ny: 0.32, label: "Line tool" },
        );
      }
      if (/\b(curve|bezier|handle|anchor)\b/.test(topic)) {
        return lesson(
          "illustrator",
          "sketch-curve",
          "Use the Pen tool: click for corners, click and drag for smooth curves. Handles control how the curve leaves each point.",
          [
            "Left toolbar: Pen tool.",
            "Click and drag to set a curved anchor with handles.",
            "Use the Direct Selection tool to move anchors or handles without redrawing.",
          ],
          { kind: "arrow", nx: 0.04, ny: 0.28, label: "Pen tool" },
        );
      }
      return lesson(
        "illustrator",
        "sketch-draw",
        "Start with the Pen or Pencil on the left toolbar. Block in the outer silhouette first, then refine curves. Seal in Doud when the outline reads well.",
        [
          "Pick Pen for precise points or Pencil for quick strokes.",
          "Draw the outer shape before details.",
          "Say hey doud, seal, when this sketch is the moment you want.",
        ],
        { kind: "arrow", nx: 0.04, ny: 0.28, label: "Toolbar" },
      );
    }
    if (/\b(pen)\b/.test(topic)) {
      return lesson(
        "illustrator",
        "pen",
        "The Pen tool is on the left toolbar. Click for corners, click and drag for curves. Close the path by clicking the first point.",
        [
          "Left toolbar: Pen tool.",
          "Click to place anchor points. Drag on a point for curve handles.",
          "Click the first point again to close the path.",
        ],
        { kind: "arrow", nx: 0.04, ny: 0.28, label: "Pen tool" },
      );
    }
    if (/\b(type|text)\b/.test(topic)) {
      return lesson(
        "illustrator",
        "type",
        "The Type tool is on the left toolbar. Click it, then click the artboard and type.",
        [
          "Left toolbar: Type tool.",
          "Click the artboard.",
          "Type, then select the tool again when you are done.",
        ],
        { kind: "arrow", nx: 0.04, ny: 0.36, label: "Type tool" },
      );
    }
    if (/\b(pathfinder|unite|minus)\b/.test(topic)) {
      return lesson(
        "illustrator",
        "pathfinder",
        "Open Window, then Pathfinder. Select two shapes, then Unite or Minus Front.",
        [
          "Window menu, Pathfinder.",
          "Select the shapes.",
          "Click Unite or Minus Front. I will not click it.",
        ],
        { kind: "arrow", nx: 0.2, ny: 0.04, label: "Window menu" },
      );
    }
    if (/\b(seal)\b/.test(topic)) {
      return lesson(
        "illustrator",
        "seal",
        "Seal is in this Doud panel. It records the moment and leaves the artboard alone.",
        [
          "Stay in the Doud panel.",
          "Press Seal.",
          "Your paths stay where they are.",
        ],
        { kind: "circle", nx: 0.5, ny: 0.92, label: "Seal" },
      );
    }
    return lesson(
      "illustrator",
      "stuck",
      topic
        ? "Hover the left toolbar. The tool name shows under the cursor. I will not edit the file."
        : "Say what you are stuck on, like sketch a line, the pen, type, or pathfinder.",
      [
        "Look at the left toolbar.",
        "Hover a tool to read its name.",
        "Click that tool, then the artboard.",
      ],
      { kind: "arrow", nx: 0.04, ny: 0.4, label: "Toolbar" },
    );
  }

  function emptyProfile() {
    return { call_name: "", awaiting_call_name: false, pending_utterance: "" };
  }

  function readCallNameProfile(jsonText) {
    if (jsonText == null || String(jsonText).trim() === "") return emptyProfile();
    try {
      var data = JSON.parse(jsonText);
      return {
        call_name: String((data && data.call_name) || "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 40),
        awaiting_call_name: !!(data && data.awaiting_call_name === true),
        pending_utterance: String((data && data.pending_utterance) || "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 240),
      };
    } catch (e) {
      return emptyProfile();
    }
  }

  function mergeProfileJson(jsonText, patch) {
    var base = {};
    try {
      if (jsonText != null && String(jsonText).trim()) base = JSON.parse(jsonText) || {};
    } catch (e) {
      base = {};
    }
    if (patch && patch.call_name !== undefined) {
      if (patch.call_name) base.call_name = patch.call_name;
      else delete base.call_name;
    }
    if (patch && patch.awaiting_call_name !== undefined) {
      if (patch.awaiting_call_name) base.awaiting_call_name = true;
      else delete base.awaiting_call_name;
    }
    if (patch && patch.pending_utterance !== undefined) {
      if (patch.pending_utterance) base.pending_utterance = patch.pending_utterance;
      else delete base.pending_utterance;
    }
    return JSON.stringify(base);
  }

  var NAME_WORD = /^(connect|reconnect|disconnect|seal|land|extrude|boolean|panel|version|pen|type|text|pathfinder|gumball|move|rotate|scale|trim|split|union|difference|dood|doud|dude|hey|please|stuck|help|unite|minus|open)$/i;
  var JUNK_NAME = /^(i|a|an|the|hey|hi|hello|yo|yes|no|ok|okay|uh|um|ah|er|hmm|what|may|call|you|your|did|not|dont|do|please|and|or|it|its|me|my|name|is|am|this|that|catch|quiet|silence|nothing|sorry|again|huh|nah|yep|nope)$/i;
  var LISTEN_PROMPT = "Listening for three seconds. Say hey doud, or anything.";
  var VISION_FALLBACK = "I cannot see the screen right now.";

  function sanitizeCallName(raw) {
    var s = norm(raw)
      .replace(WAKE, " ")
      .replace(/\b(my name is|call me|i am|im|i m|this is|it is|its)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 40);
    if (!s || s.length < 2 || !/^[a-z][a-z '\-]{1,39}$/i.test(s)) return "";
    if (/\bi did not\b/.test(s)) return "";
    var words = s.split(" ").slice(0, 3);
    for (var i = 0; i < words.length; i++) {
      if (words[i].length < 2 || NAME_WORD.test(words[i]) || JUNK_NAME.test(words[i])) return "";
    }
    return words
      .map(function (w) {
        return w.charAt(0).toUpperCase() + w.slice(1);
      })
      .join(" ");
  }

  function wakeBody(text) {
    var heard = norm(text).replace(/\bdu{2,}de\b/g, "dude");
    return {
      woke: /\b(dood|doud|dude)\b/.test(heard),
      body: heard.replace(WAKE, " ").replace(/\s+/g, " ").trim(),
    };
  }

  function looksLikeRequest(body) {
    if (!body) return false;
    var parsed = parseUtterance("hey dood " + body);
    if (parsed.action) return true;
    return /\b(extrude|boolean|union|difference|scale|gumball|move|rotate|trim|split|seal|land|pen|type|text|pathfinder|unite|minus|stuck|sketch|draw|line|curve|polyline|pencil|anchor|bezier)\b/.test(body);
  }

  function introLesson(host, action, id, speak, patch, followUp) {
    return {
      heard: true,
      reason: "intro",
      action: action,
      host: host === "illustrator" ? "illustrator" : "rhino",
      id: id,
      speak: speak,
      steps: [],
      mark: null,
      executes_geometry: false,
      profilePatch: patch,
      followUp: followUp || "",
    };
  }

  function askForName(host, pending) {
    return introLesson(
      host,
      "intro",
      "intro",
      "Hey, what may I call you?",
      { awaiting_call_name: true, pending_utterance: pending || "" },
      "",
    );
  }

  function savedName(host, name, followUp) {
    var speak = followUp
      ? "Hey, " + name + "."
      : "Hey, " + name + ". What do you need?";
    return introLesson(
      host,
      "intro-done",
      "intro-done",
      speak,
      { call_name: name, awaiting_call_name: false, pending_utterance: "" },
      followUp || "",
    );
  }

  /** Audio only. Panel and command-line text stay spelled Doud. */
  function pronounceForSpeech(text) {
    return String(text || "").replace(/\b[Dd]oud\b/g, "dude");
  }

  function withVisionFallback(localSpeak) {
    var line = String(localSpeak || "").replace(/\s+/g, " ").trim();
    if (!line) return VISION_FALLBACK;
    if (line.toLowerCase().indexOf(VISION_FALLBACK.toLowerCase()) >= 0) return line;
    return line + " " + VISION_FALLBACK;
  }

  /** Corpus and named commands stay local. Other questions go to the vision teacher. */
  function wantsVision(lesson) {
    if (!lesson || !lesson.heard) return false;
    if (lesson.action) return false;
    if (lesson.reason === "corpus" || lesson.reason === "do") return false;
    return true;
  }

  function isMicFailureLine(text) {
    var lower = String(text || "").toLowerCase();
    if (!lower.trim()) return true;
    return (
      lower.indexOf("clip was quiet") >= 0 ||
      lower.indexOf("could not get enough from the microphone") >= 0 ||
      lower.indexOf("could not make out words") >= 0
    );
  }

  /** Prefix a spoken line with the saved name. Leaves a line that already starts with it. */
  function address(speak, callName) {
    var line = String(speak || "").replace(/\s+/g, " ").trim();
    var name = String(callName || "").trim();
    if (!line || !name) return line;
    if (line.toLowerCase().indexOf(name.toLowerCase()) === 0) return line;
    return name + ", " + line.charAt(0).toLowerCase() + line.slice(1);
  }

  /**
   * First wake asks what to call you. A name in the same phrase is kept.
   * A request in that phrase is stored and run after the name.
   * Later, "hey dood, call me Sam" renames. call_name stays in ~/.esi/hey-dood.json.
   */
  function handleCallNameIntro(profile, utterance, host) {
    profile = profile || emptyProfile();
    var resolvedHost = host === "illustrator" ? "illustrator" : "rhino";
    var wb = wakeBody(utterance);

    if (profile.call_name) {
      if (!wb.woke) return null;
      var rename = wb.body.match(/^(?:my name is|call me|i am|im|i m|this is)\s+(.+)$/);
      if (!rename) return null;
      var next = sanitizeCallName(rename[1]);
      if (!next) {
        return introLesson(resolvedHost, "intro", "intro", "I did not catch that. What may I call you?", {}, "");
      }
      return introLesson(
        resolvedHost,
        "intro-done",
        "intro-rename",
        "Okay, I will call you " + next + ".",
        { call_name: next, awaiting_call_name: false, pending_utterance: "" },
        "",
      );
    }

    if (profile.awaiting_call_name) {
      if (wb.woke && !wb.body) return askForName(resolvedHost, profile.pending_utterance || "");
      if (wb.woke && looksLikeRequest(wb.body)) return askForName(resolvedHost, String(utterance || "").trim());
      if (!wb.woke && looksLikeRequest(norm(utterance))) {
        return askForName(resolvedHost, "hey dood " + norm(utterance));
      }
      var heardName = sanitizeCallName(utterance);
      if (!heardName) {
        return introLesson(
          resolvedHost,
          "intro",
          "intro",
          "I did not catch that. What may I call you?",
          { awaiting_call_name: true, pending_utterance: profile.pending_utterance || "" },
          "",
        );
      }
      return savedName(resolvedHost, heardName, profile.pending_utterance || "");
    }

    if (!wb.woke) return null;
    var lead = wb.body.match(/^(?:my name is|call me|i am|im|i m|this is)\s+([a-z][a-z '\-]{0,40})(?:\s+(.*))?$/);
    if (lead) {
      var led = sanitizeCallName(lead[1]);
      var rest = String(lead[2] || "").trim();
      if (led) {
        var follow = rest && looksLikeRequest(rest) ? "hey dood " + rest : "";
        return savedName(resolvedHost, led, follow);
      }
    }
    if (!wb.body) return askForName(resolvedHost, "");
    if (looksLikeRequest(wb.body)) return askForName(resolvedHost, String(utterance || "").trim());
    var glued = sanitizeCallName(wb.body);
    if (glued && glued.toLowerCase() === wb.body) return savedName(resolvedHost, glued, "");
    return askForName(resolvedHost, "");
  }

  function coach(host, text) {
    var parsed = parseUtterance(text);
    var resolvedHost = host === "illustrator" ? "illustrator" : "rhino";
    if (!parsed.heard) {
      return {
        heard: false,
        reason: parsed.reason,
        action: "",
        executes_geometry: false,
        speak: "",
        steps: [],
        mark: null,
        id: "",
        host: resolvedHost,
      };
    }
    if (parsed.action) {
      return {
        heard: true,
        reason: "action",
        action: parsed.action,
        host: resolvedHost,
        id: parsed.action,
        speak: ACTION_SPEAK[parsed.action] || "",
        steps: [],
        mark: null,
        executes_geometry: parsed.action === "land",
      };
    }
    var corpusHit = matchToolLesson(resolvedHost, parsed.topic);
    var lessonOut = corpusHit || (resolvedHost === "illustrator" ? illustrator(parsed.topic) : rhino(parsed.topic));
    var reason = corpusHit ? (parsed.reason === "do" ? "do" : "corpus") : parsed.reason;
    if (parsed.reason === "do") {
      lessonOut = {
        host: lessonOut.host,
        id: lessonOut.id,
        speak: "I will show you. I will not change the drawing. " + lessonOut.speak,
        steps: lessonOut.steps,
        mark: lessonOut.mark,
        executes_geometry: false,
      };
    }
    return {
      heard: true,
      reason: reason,
      action: "",
      host: lessonOut.host,
      id: lessonOut.id,
      speak: lessonOut.speak,
      steps: lessonOut.steps,
      mark: lessonOut.mark,
      executes_geometry: false,
    };
  }

  /**
   * Latest Dood stays quiet unless ~/.esi/hey-dood.json says unlock true,
   * or the installed build was stamped with the voice buddy (buddy: "voice").
   * Missing file, bad JSON, or unlock false: protected.
   */
  function readUxConsent(jsonText) {
    if (jsonText == null || String(jsonText).trim() === "") return false;
    try {
      var data = JSON.parse(jsonText);
      return !!(data && data.opted_in === true);
    } catch (e) {
      return false;
    }
  }

  function readUnlock(jsonText) {
    if (jsonText == null || String(jsonText).trim() === "") return false;
    try {
      var data = JSON.parse(jsonText);
      if (!data) return false;
      if (data.unlock === true) return true;
      return data.buddy === "voice";
    } catch (e) {
      return false;
    }
  }

  function readMicOk(jsonText) {
    if (jsonText == null || String(jsonText).trim() === "") return false;
    try {
      var data = JSON.parse(jsonText);
      return !!(data && data.mic_ok === true);
    } catch (e) {
      return false;
    }
  }

  function mergeMicOkJson(jsonText) {
    var map = {};
    if (jsonText != null && String(jsonText).trim() !== "") {
      try {
        map = JSON.parse(jsonText);
        if (!map || typeof map !== "object") map = {};
      } catch (e) {
        map = {};
      }
    }
    map.mic_ok = true;
    return JSON.stringify(map);
  }

  function selfTest() {
    var errors = [];
    function eq(actual, expected, label) {
      if (actual !== expected) errors.push(label + ": " + actual);
    }
    eq(parseUtterance("dood").heard, true, "bare dood wakes");
    eq(parseUtterance("doud").heard, true, "doud wakes");
    eq(parseUtterance("dude").heard, true, "dude wakes");
    eq(parseUtterance("duuuude show me extrude").heard, true, "stretched dude wakes");
    eq(parseUtterance("hello there").reason, "no-wake", "no wake");
    eq(parseUtterance("hey dood how do I extrude").heard, true, "wake extrude");
    eq(coach("rhino", "dude, my turn").action, "my-turn", "my turn a");
    eq(coach("rhino", "my turn, dude").action, "my-turn", "my turn b");
    eq(coach("rhino", "your turn").heard, false, "your turn needs a wake");
    eq(coach("rhino", "dude, your turn").action, "your-turn", "your turn a");
    eq(coach("rhino", "your turn, dude").action, "your-turn", "your turn b");
    eq(coach("rhino", "hey doud, connect").action, "connect", "connect");
    eq(coach("rhino", "hey dude, seal").action, "seal", "seal");
    eq(coach("rhino", "hey dude, seal").executes_geometry, false, "seal never lands");
    eq(coach("rhino", "dude land here").action, "land", "land");
    eq(coach("rhino", "dude land here").executes_geometry, true, "land is travel");
    eq(coach("rhino", "hey dood how do I seal").action, "", "seal question is a lesson");
    eq(coach("rhino", "dude fix this").action, "", "vague fix never lands");
    eq(coach("rhino", "hey doud, where am I").action, "status", "status where");
    eq(coach("illustrator", "dude what am I making").action, "status", "status making");
    var st = statusSpeak({ vault_title: "Microhome", sheet_name: "plan.ai", last_seal: "Roof pitch", moment_count: 2, recent_moments: ["Move 1 object"] });
    if (st.indexOf("Microhome") === -1 || st.indexOf("plan.ai") === -1 || st.indexOf("Roof pitch") === -1 || st.indexOf("Move 1 object") === -1) errors.push("status speak: " + st);
    if (statusSpeak(null).indexOf("Not connected") === -1) errors.push("status speak disconnected");
    eq(readUnlock('{"buddy":"voice"}'), true, "voice build unlock");
    eq(readUnlock('{"buddy":"quiet"}'), false, "quiet build stays protected");
    var seen = applyVisionLesson(
      { speak: "Look at the gumball.", steps: ["Click it"], mark: { kind: "arrow", nx: 2, ny: -1, label: "Gumball" }, executes_geometry: true },
      "rhino",
    );
    eq(seen && seen.executes_geometry, false, "vision geometry");
    eq(seen && seen.mark && seen.mark.nx, 1, "vision nx");
    eq(seen && seen.mark && seen.mark.ny, 0, "vision ny");
    eq(applyVisionLesson({}, "rhino"), null, "empty vision");
    var extrude = coach("rhino", "hey dood how do I extrude");
    eq(extrude.id, "rhino-extrude-crv", "extrude id");
    eq(extrude.reason, "corpus", "extrude corpus");
    eq(extrude.executes_geometry, false, "extrude geometry");
    eq(extrude.mark && extrude.mark.kind, "arrow", "extrude mark");
    var pen = coach("illustrator", "dood show me how to use the pen");
    eq(pen.id, "ill-pen", "pen id");
    eq(pen.executes_geometry, false, "pen geometry");
    var sketchLine = coach("rhino", "hey dude how do I sketch a line");
    eq(sketchLine.id, "rhino-line", "sketch line id");
    eq(sketchLine.executes_geometry, false, "sketch line geometry");
    var sketchCurve = coach("illustrator", "dude show me how to draw a curve");
    eq(sketchCurve.id, "ill-curve-handles", "illustrator sketch curve");
    var doing = coach("rhino", "dood do this boolean");
    eq(doing.heard, true, "do this heard");
    eq(doing.id, "rhino-boolean", "boolean id");
    eq(doing.executes_geometry, false, "do this geometry");
    if (doing.speak.indexOf("will not change") === -1) errors.push("do this promise");
    eq(readUnlock(""), false, "empty unlock");
    eq(readUnlock("{"), false, "bad unlock");
    eq(readUnlock('{"unlock":false}'), false, "false unlock");
    eq(readUnlock('{"unlock":true}'), true, "true unlock");
    eq(readMicOk('{"mic_ok":true}'), true, "mic ok");
    eq(readMicOk('{"buddy":"voice"}'), false, "mic not yet");
    eq(JSON.parse(mergeMicOkJson('{"buddy":"voice"}')).mic_ok, true, "merge mic ok");
    eq(readUxConsent('{"opted_in":true}'), true, "ux yes");
    eq(readUxConsent('{"opted_in":false}'), false, "ux no");
    eq(PROTECTED_VERSION, "1.8.52", "protected version");
    var askName = handleCallNameIntro({ call_name: "", awaiting_call_name: false }, "hey dood");
    eq(askName && askName.speak, "Hey, what may I call you?", "intro ask");
    eq(askName && askName.profilePatch && askName.profilePatch.awaiting_call_name, true, "intro awaiting");
    var named = handleCallNameIntro({ call_name: "", awaiting_call_name: true }, "Nana");
    if (!named || named.speak.indexOf("Nana") === -1) errors.push("intro name: " + (named && named.speak));
    eq(named && named.profilePatch && named.profilePatch.call_name, "Nana", "intro saved");
    eq(handleCallNameIntro({ call_name: "Sam", awaiting_call_name: false }, "hey dood"), null, "intro skip");
    var glued = handleCallNameIntro({ call_name: "", awaiting_call_name: false }, "hey dood Nana");
    eq(glued && glued.profilePatch && glued.profilePatch.call_name, "Nana", "name in same phrase");
    var queued = handleCallNameIntro({ call_name: "", awaiting_call_name: false }, "hey dood show me extrude");
    eq(queued && queued.speak, "Hey, what may I call you?", "request waits for name");
    eq(queued && queued.profilePatch && queued.profilePatch.pending_utterance, "hey dood show me extrude", "request stored");
    var after = handleCallNameIntro(
      { call_name: "", awaiting_call_name: true, pending_utterance: "hey dood show me extrude" },
      "Nana",
    );
    eq(after && after.followUp, "hey dood show me extrude", "request resumes");
    var reask = handleCallNameIntro({ call_name: "", awaiting_call_name: true }, "hey dood");
    eq(reask && reask.speak, "Hey, what may I call you?", "bare wake reasks");
    var notCmd = handleCallNameIntro({ call_name: "", awaiting_call_name: true }, "connect");
    eq(notCmd && notCmd.profilePatch && notCmd.profilePatch.call_name, undefined, "command is not a name");
    var renamed = handleCallNameIntro({ call_name: "Sam", awaiting_call_name: false }, "hey dood call me Nana");
    eq(renamed && renamed.profilePatch && renamed.profilePatch.call_name, "Nana", "rename");
    eq(address("Type ExtrudeCrv.", "Nana"), "Nana, type ExtrudeCrv.", "address");
    eq(address("Nana, already.", "Nana"), "Nana, already.", "address once");
    var junkI = handleCallNameIntro({ call_name: "", awaiting_call_name: true }, "I");
    eq(junkI && junkI.profilePatch && junkI.profilePatch.call_name, undefined, "junk I is not a name");
    if (!junkI || junkI.speak.indexOf("Hey, I") >= 0) errors.push("junk I greeting: " + (junkI && junkI.speak));
    if (!junkI || junkI.speak.indexOf("What may I call you") === -1) errors.push("junk I reasks");
    ["a", "the", "hey", "i did not", ""].forEach(function (junk) {
      var row = handleCallNameIntro({ call_name: "", awaiting_call_name: true }, junk);
      if (row && row.profilePatch && row.profilePatch.call_name) errors.push("junk saved: " + junk);
      if (row && String(row.speak).indexOf("Hey, I") >= 0) errors.push("junk greeting: " + junk);
    });
    if (LISTEN_PROMPT.indexOf("hey doud") === -1) errors.push("listen prompt spelling");
    if (LISTEN_PROMPT.toLowerCase().indexOf("hey dude") >= 0) errors.push("listen prompt must stay doud");
    eq(pronounceForSpeech(LISTEN_PROMPT), "Listening for three seconds. Say hey dude, or anything.", "speak dude");
    if (pronounceForSpeech("Open Doud.").indexOf("Doud") >= 0) errors.push("spoken payload still says Doud");
    eq(wantsVision(coach("rhino", "hey doud, connect")), false, "connect skips vision");
    eq(wantsVision(coach("rhino", "hey dood how do I extrude")), false, "corpus skips vision");
    eq(wantsVision(coach("rhino", "hey dood what is this fillet")), true, "unknown question uses vision");
    return { ok: errors.length === 0, errors: errors };
  }

  return {
    PROTECTED_VERSION: PROTECTED_VERSION,
    ACTION_SPEAK: ACTION_SPEAK,
    statusSpeak: statusSpeak,
    parseUtterance: parseUtterance,
    matchToolLesson: matchToolLesson,
    loadToolCorpus: loadToolCorpus,
    coach: coach,
    applyVisionLesson: applyVisionLesson,
    readUnlock: readUnlock,
    readMicOk: readMicOk,
    mergeMicOkJson: mergeMicOkJson,
    readUxConsent: readUxConsent,
    readCallNameProfile: readCallNameProfile,
    mergeProfileJson: mergeProfileJson,
    handleCallNameIntro: handleCallNameIntro,
    address: address,
    pronounceForSpeech: pronounceForSpeech,
    withVisionFallback: withVisionFallback,
    wantsVision: wantsVision,
    isMicFailureLine: isMicFailureLine,
    LISTEN_PROMPT: LISTEN_PROMPT,
    selfTest: selfTest,
  };
});
