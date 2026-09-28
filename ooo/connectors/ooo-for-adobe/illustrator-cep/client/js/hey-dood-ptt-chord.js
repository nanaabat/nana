/**
 * Push-to-talk chord parsing (mirrors Ooo.Client.HeyDoodPttChord + HeyDoodConfig).
 * Default is Ctrl+Shift+Space. Win+D is Windows Show Desktop and is migrated on load.
 * CEP cannot install a global low-level hook. Listeners work when Illustrator or the
 * Doud panel is focused (registerKeyEventsInterest plus keydown/keyup).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.HeyDoodPttChord = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var DEFAULT_CHORD = "Ctrl+Shift+Space";
  var DEFAULT_FALLBACKS = ["Ctrl+Alt+Space", "Ctrl+Shift+D"];

  function compact(label) {
    return String(label || "")
      .replace(/[\s\-_]/g, "")
      .toUpperCase();
  }

  function isRetiredShowDesktop(label) {
    var n = compact(label);
    return (
      n === "WIN+D" ||
      n === "WINDOWS+D" ||
      n === "META+D" ||
      n === "OS+D" ||
      n === "SHOWDESKTOP" ||
      n === "WINDOWSSHOWDESKTOP" ||
      n === "WINSHOWDESKTOP"
    );
  }

  function shouldResetFallbacks(list) {
    if (!list || !list.length) return true;
    if (list.length !== 2) return false;
    var a = compact(list[0]);
    var b = compact(list[1]);
    return (
      (a === "WIN+SHIFT+D" && b === "CTRL+SHIFT+D") ||
      (a === "CTRL+SHIFT+D" && b === "WIN+SHIFT+D")
    );
  }

  function parsePart(part) {
    var p = String(part || "")
      .trim()
      .toUpperCase();
    if (!p) return null;
    if (p === "WIN" || p === "WINDOWS" || p === "META") return { type: "mod", name: "meta" };
    if (p === "CTRL" || p === "CONTROL") return { type: "mod", name: "ctrl" };
    if (p === "SHIFT") return { type: "mod", name: "shift" };
    if (p === "ALT" || p === "MENU") return { type: "mod", name: "alt" };
    if (p === "SPACE" || p === "SPACEBAR" || p === "SPC") return { type: "key", code: "Space" };
    if (p.length === 1) return { type: "key", code: "Key" + p.toUpperCase() };
    return null;
  }

  /** @returns {{ mods: object, keys: string[], label: string } | null} */
  function parseChord(label) {
    if (!label || !String(label).trim()) return null;
    var mods = { meta: false, ctrl: false, shift: false, alt: false };
    var keys = [];
    var parts = String(label).split("+");
    for (var i = 0; i < parts.length; i++) {
      var bit = parsePart(parts[i]);
      if (!bit) return null;
      if (bit.type === "mod") mods[bit.name] = true;
      else keys.push(bit.code);
    }
    if (!keys.length && !mods.meta && !mods.ctrl && !mods.shift && !mods.alt) return null;
    return { mods: mods, keys: keys, label: String(label).trim() };
  }

  function readSettings(jsonText) {
    var settings = {
      enabled: true,
      continuousListen: false,
      chord: DEFAULT_CHORD,
      fallbackChords: DEFAULT_FALLBACKS.slice(),
      migrated: false,
      json: null,
    };
    if (jsonText == null || !String(jsonText).trim()) return settings;
    var parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch (e) {
      return settings;
    }
    if (!parsed || typeof parsed !== "object") return settings;
    var ptt = parsed.ptt;
    if (!ptt || typeof ptt !== "object") return settings;
    if (ptt.enabled === false) settings.enabled = false;
    if (ptt.continuous_listen === true) settings.continuousListen = true;
    var chord = ptt.chord ? String(ptt.chord).trim() : "";
    var fallbacks = [];
    if (Array.isArray(ptt.fallback_chords)) {
      for (var i = 0; i < ptt.fallback_chords.length; i++) {
        var c = String(ptt.fallback_chords[i] || "").trim();
        if (c) fallbacks.push(c);
      }
    }
    var migrated = false;
    if (isRetiredShowDesktop(chord)) {
      chord = DEFAULT_CHORD;
      migrated = true;
      if (shouldResetFallbacks(fallbacks)) fallbacks = DEFAULT_FALLBACKS.slice();
      else {
        var kept = [];
        for (var k = 0; k < fallbacks.length; k++) {
          if (!isRetiredShowDesktop(fallbacks[k])) kept.push(fallbacks[k]);
        }
        fallbacks = kept.length ? kept : DEFAULT_FALLBACKS.slice();
      }
    }
    if (!chord) chord = DEFAULT_CHORD;
    if (!fallbacks.length) fallbacks = DEFAULT_FALLBACKS.slice();
    settings.chord = chord;
    settings.fallbackChords = fallbacks;
    settings.enabled = ptt.enabled !== false;
    settings.migrated = migrated;
    if (migrated) {
      parsed.ptt.chord = chord;
      parsed.ptt.fallback_chords = fallbacks.slice();
      if (typeof parsed.ptt.enabled !== "boolean") parsed.ptt.enabled = settings.enabled;
      settings.json = JSON.stringify(parsed, null, 2);
    }
    return settings;
  }

  function pickChord(settings) {
    var list = [];
    var chord = settings && settings.chord ? String(settings.chord).trim() : "";
    if (!chord || isRetiredShowDesktop(chord)) chord = DEFAULT_CHORD;
    list.push(chord);
    var fb = settings && (settings.fallbackChords || settings.fallback_chords);
    if (fb && fb.length) {
      for (var i = 0; i < fb.length; i++) list.push(fb[i]);
    } else {
      for (var d = 0; d < DEFAULT_FALLBACKS.length; d++) list.push(DEFAULT_FALLBACKS[d]);
    }
    for (var j = 0; j < list.length; j++) {
      if (isRetiredShowDesktop(list[j])) continue;
      var spec = parseChord(list[j]);
      if (spec) return spec;
    }
    return parseChord(DEFAULT_CHORD);
  }

  function keyId(e) {
    if (!e) return "";
    if (e.code === "Space" || e.key === " " || e.keyCode === 32) return "Space";
    if (e.code && e.code.indexOf("Key") === 0 && e.code.length === 4) return e.code;
    if (e.key && String(e.key).length === 1 && /[A-Za-z0-9]/.test(e.key)) {
      return "Key" + String(e.key).toUpperCase();
    }
    return "";
  }

  function trackFromEvent(state, e, down) {
    var key = e.key || "";
    var code = e.keyCode || 0;
    if (key === "Meta" || key === "OS" || code === 91 || code === 92) state.mods.meta = !!down;
    if (key === "Control" || code === 17) state.mods.ctrl = !!down;
    if (key === "Shift" || code === 16) state.mods.shift = !!down;
    if (key === "Alt" || code === 18) state.mods.alt = !!down;
    var id = keyId(e);
    if (!id) return;
    if (down) state.keys[id] = true;
    else delete state.keys[id];
  }

  function modsMatch(spec, state) {
    return (
      !!spec.mods.meta === !!state.mods.meta &&
      !!spec.mods.ctrl === !!state.mods.ctrl &&
      !!spec.mods.shift === !!state.mods.shift &&
      !!spec.mods.alt === !!state.mods.alt
    );
  }

  function chordMatched(spec, state) {
    if (!modsMatch(spec, state)) return false;
    if (!spec.keys.length) return true;
    for (var i = 0; i < spec.keys.length; i++) {
      if (!state.keys[spec.keys[i]]) return false;
    }
    return true;
  }

  /**
   * JSON for CSInterface.registerKeyEventsInterest so Illustrator forwards the chord
   * while the artboard is focused, not only when a panel text box is focused.
   */
  function cepInterestJson(spec) {
    if (!spec || !spec.keys || !spec.keys.length) return "[]";
    var keyCode = 0;
    if (spec.keys[0] === "Space") keyCode = 32;
    else if (spec.keys[0].indexOf("Key") === 0 && spec.keys[0].length === 4) {
      keyCode = spec.keys[0].charCodeAt(3);
    }
    if (!keyCode) return "[]";
    return JSON.stringify([
      {
        keyCode: keyCode,
        ctrlKey: !!spec.mods.ctrl,
        altKey: !!spec.mods.alt,
        shiftKey: !!spec.mods.shift,
        metaKey: !!spec.mods.meta,
      },
    ]);
  }

  /**
   * Window-level capture listeners. Returns a dispose function.
   * onPress/onRelease mirror Rhino PTT hold semantics.
   */
  function installWindowPtt(spec, onPress, onRelease) {
    if (!spec || typeof window === "undefined") return function () {};
    var state = { mods: { meta: false, ctrl: false, shift: false, alt: false }, keys: {} };
    var held = false;

    function onKeyDown(e) {
      trackFromEvent(state, e, true);
      if (!chordMatched(spec, state)) return;
      try {
        e.preventDefault();
        e.stopPropagation();
      } catch (err) {}
      if (!held) {
        held = true;
        onPress();
      }
    }

    function onKeyUp(e) {
      trackFromEvent(state, e, false);
      if (held && !chordMatched(spec, state)) {
        held = false;
        onRelease();
      }
    }

    function onBlur() {
      if (held) {
        held = false;
        state.keys = {};
        onRelease();
      }
    }

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("blur", onBlur, true);
    return function dispose() {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("blur", onBlur, true);
      if (held) {
        held = false;
        onRelease();
      }
    };
  }

  function selfTest() {
    var errors = [];
    function eq(actual, expected, label) {
      if (actual !== expected) errors.push(label + ": " + actual);
    }
    var space = parseChord("Ctrl+Shift+Space");
    eq(!!space, true, "space parses");
    eq(space && space.keys[0], "Space", "space key");
    eq(space && space.mods.ctrl, true, "space ctrl");
    eq(space && space.mods.shift, true, "space shift");
    eq(space && space.mods.alt, false, "space alt");
    eq(space && space.mods.meta, false, "space meta");
    var alt = parseChord("Ctrl+Alt+Space");
    eq(alt && alt.mods.alt, true, "alt space");
    eq(alt && alt.keys[0], "Space", "alt space key");
    var d = parseChord("Ctrl+Shift+D");
    eq(d && d.keys[0], "KeyD", "shift d");
    eq(parseChord("not a chord"), null, "garbage");
    eq(isRetiredShowDesktop("Win+D"), true, "win d retired");
    eq(isRetiredShowDesktop("Windows+D"), true, "windows d retired");
    eq(isRetiredShowDesktop("show desktop"), true, "show desktop retired");
    eq(isRetiredShowDesktop("Ctrl+Shift+Space"), false, "default stays");
    var migrated = readSettings(
      '{"buddy":"voice","ptt":{"enabled":true,"chord":"Win+D","fallback_chords":["Win+Shift+D","Ctrl+Shift+D"]}}',
    );
    eq(migrated.chord, DEFAULT_CHORD, "migrate chord");
    eq(migrated.migrated, true, "migrate flag");
    eq(migrated.fallbackChords[0], "Ctrl+Alt+Space", "migrate fallback 0");
    eq(migrated.fallbackChords[1], "Ctrl+Shift+D", "migrate fallback 1");
    eq(migrated.json.indexOf("Win+D") === -1, true, "rewritten json drops Win+D");
    eq(migrated.json.indexOf("voice") > -1, true, "rewrite keeps buddy");
    var custom = readSettings('{"ptt":{"chord":"Ctrl+Alt+H"}}');
    eq(custom.chord, "Ctrl+Alt+H", "custom chord");
    eq(custom.migrated, false, "custom not migrated");
    eq(pickChord(null).label, DEFAULT_CHORD, "empty pick");
    eq(pickChord({ chord: "Win+D" }).label, DEFAULT_CHORD, "retired pick");
    eq(pickChord({ chord: "nope", fallbackChords: ["Ctrl+Alt+Space"] }).label, "Ctrl+Alt+Space", "fallback pick");
    var interest = JSON.parse(cepInterestJson(space));
    eq(interest[0].keyCode, 32, "cep space");
    eq(interest[0].ctrlKey, true, "cep ctrl");
    eq(interest[0].shiftKey, true, "cep shift");
    eq(interest[0].metaKey, false, "cep meta");
    return { ok: errors.length === 0, errors: errors };
  }

  return {
    DEFAULT_CHORD: DEFAULT_CHORD,
    DEFAULT_FALLBACKS: DEFAULT_FALLBACKS,
    parseChord: parseChord,
    pickChord: pickChord,
    readSettings: readSettings,
    isRetiredShowDesktop: isRetiredShowDesktop,
    cepInterestJson: cepInterestJson,
    installWindowPtt: installWindowPtt,
    selfTest: selfTest,
  };
});
