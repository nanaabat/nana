/**
 * Push-to-talk chord parsing (mirrors Ooo.Rhino.HeyDoodPttHotkey + HeyDoodConfig).
 * CEP cannot install a global low-level hook; listeners work when the panel or
 * Illustrator window has focus and may call preventDefault on matched chords.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.HeyDoodPttChord = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function parsePart(part) {
    var p = String(part || "")
      .trim()
      .toUpperCase();
    if (!p) return null;
    if (p === "WIN" || p === "WINDOWS") return { type: "mod", name: "meta" };
    if (p === "CTRL" || p === "CONTROL") return { type: "mod", name: "ctrl" };
    if (p === "SHIFT") return { type: "mod", name: "shift" };
    if (p === "ALT" || p === "MENU") return { type: "mod", name: "alt" };
    if (p.length === 1) return { type: "key", code: "Key" + p.toUpperCase(), label: p.toUpperCase() };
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

  function pickChord(settings) {
    var list = [];
    if (settings && settings.chord) list.push(settings.chord);
    if (settings && settings.fallbackChords) {
      for (var i = 0; i < settings.fallbackChords.length; i++) list.push(settings.fallbackChords[i]);
    }
    for (var j = 0; j < list.length; j++) {
      var spec = parseChord(list[j]);
      if (spec) return spec;
    }
    return parseChord("Win+D");
  }

  function trackFromEvent(state, e, down) {
    if (e.key === "Meta" || e.key === "OS") state.mods.meta = down ? true : false;
    if (e.key === "Control") state.mods.ctrl = down ? true : false;
    if (e.key === "Shift") state.mods.shift = down ? true : false;
    if (e.key === "Alt") state.mods.alt = down ? true : false;
    if (down && e.code && e.code.indexOf("Key") === 0) state.keys[e.code] = true;
    if (!down && e.code && e.code.indexOf("Key") === 0) delete state.keys[e.code];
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
   * Window-level capture listeners. Returns a dispose function.
   * onPress/onRelease mirror Rhino PTT hold semantics.
   */
  function installWindowPtt(spec, onPress, onRelease) {
    if (!spec) return function () {};
    var state = { mods: { meta: false, ctrl: false, shift: false, alt: false }, keys: {} };
    var held = false;

    function onKeyDown(e) {
      trackFromEvent(state, e, true);
      if (chordMatched(spec, state) && !held) {
        held = true;
        try {
          e.preventDefault();
          e.stopPropagation();
        } catch (err) {}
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

  return {
    parseChord: parseChord,
    pickChord: pickChord,
    installWindowPtt: installWindowPtt,
  };
});
