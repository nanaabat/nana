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
      return "Not connected yet. Say hey doud, connect, and I will remember this sheet from then on.";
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
    if (/\b(seal)\b/.test(topic)) {
      return lesson(
        "rhino",
        "seal",
        "Seal is the button in the Dood panel. It names this moment and does not move your geometry.",
        [
          "Open the Dood panel.",
          "Press Seal.",
          "The canvas stays as it is.",
        ],
        { kind: "circle", nx: 0.9, ny: 0.5, label: "Dood panel" },
      );
    }
    if (/\b(land)\b/.test(topic)) {
      return lesson(
        "rhino",
        "land",
        "Land is the only way to make a past moment your Working geometry. Use the Land button, not Seal.",
        [
          "Click a Seal or moment in Dood.",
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
        : "Say what you are stuck on, like extrude, boolean, or seal.",
      [
        "Click the command line at the bottom of Rhino.",
        "Type the command name and press Enter.",
        "Follow the prompts in that same line.",
      ],
      { kind: "arrow", nx: 0.5, ny: 0.92, label: "Command line" },
    );
  }

  function illustrator(topic) {
    if (/\b(pen)\b/.test(topic)) {
      return lesson(
        "illustrator",
        "pen",
        "The Pen tool is on the left toolbar. Click it, then click the artboard to place points.",
        [
          "Left toolbar: Pen tool.",
          "Click to place anchor points.",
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
        "Seal is in this Dood panel. It records the moment and leaves the artboard alone.",
        [
          "Stay in the Dood panel.",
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
        : "Say what you are stuck on, like the pen, type, or pathfinder.",
      [
        "Look at the left toolbar.",
        "Hover a tool to read its name.",
        "Click that tool, then the artboard.",
      ],
      { kind: "arrow", nx: 0.04, ny: 0.4, label: "Toolbar" },
    );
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
    var lessonOut = resolvedHost === "illustrator" ? illustrator(parsed.topic) : rhino(parsed.topic);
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
      reason: parsed.reason,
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
    eq(extrude.id, "extrude", "extrude id");
    eq(extrude.executes_geometry, false, "extrude geometry");
    eq(extrude.mark && extrude.mark.kind, "arrow", "extrude mark");
    var pen = coach("illustrator", "dood show me how to use the pen");
    eq(pen.id, "pen", "pen id");
    eq(pen.executes_geometry, false, "pen geometry");
    var doing = coach("rhino", "dood do this boolean");
    eq(doing.heard, true, "do this heard");
    eq(doing.id, "boolean", "boolean id");
    eq(doing.executes_geometry, false, "do this geometry");
    if (doing.speak.indexOf("will not change") === -1) errors.push("do this promise");
    eq(readUnlock(""), false, "empty unlock");
    eq(readUnlock("{"), false, "bad unlock");
    eq(readUnlock('{"unlock":false}'), false, "false unlock");
    eq(readUnlock('{"unlock":true}'), true, "true unlock");
    eq(readUxConsent('{"opted_in":true}'), true, "ux yes");
    eq(readUxConsent('{"opted_in":false}'), false, "ux no");
    eq(PROTECTED_VERSION, "1.8.52", "protected version");
    return { ok: errors.length === 0, errors: errors };
  }

  return {
    PROTECTED_VERSION: PROTECTED_VERSION,
    ACTION_SPEAK: ACTION_SPEAK,
    statusSpeak: statusSpeak,
    parseUtterance: parseUtterance,
    coach: coach,
    applyVisionLesson: applyVisionLesson,
    readUnlock: readUnlock,
    readUxConsent: readUxConsent,
    selfTest: selfTest,
  };
});
