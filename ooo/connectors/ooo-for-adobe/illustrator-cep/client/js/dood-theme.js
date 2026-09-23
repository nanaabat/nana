/**
 * Dood theme for Illustrator: follow the host UI brightness (Preferences >
 * User Interface, four levels) so the panel reads as part of Illustrator,
 * while keeping the Dood look (teal accent, rounded chips, quiet type).
 *
 * Contrast rules follow new/esi/.cursor/rules/ui-contrast-themes.mdc: ink is
 * always derived from the surface luminance, never hardcoded.
 */
(function (root) {
  "use strict";

  function clamp(v) {
    return Math.max(0, Math.min(255, Math.round(v)));
  }

  function toHex(rgb) {
    return (
      "#" +
      [rgb.r, rgb.g, rgb.b]
        .map(function (c) {
          var s = clamp(c).toString(16);
          return s.length === 1 ? "0" + s : s;
        })
        .join("")
    );
  }

  function luminance(rgb) {
    return (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
  }

  function shift(rgb, amount) {
    return { r: rgb.r + amount, g: rgb.g + amount, b: rgb.b + amount };
  }

  function mix(a, b, t) {
    return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t };
  }

  /** Build CSS custom properties from one panel background color. */
  function paletteFor(bg) {
    var dark = luminance(bg) < 0.5;
    var ink = dark ? { r: 244, g: 244, b: 245 } : { r: 24, g: 24, b: 27 };
    var surface = shift(bg, dark ? 14 : -8);
    var border = shift(bg, dark ? 34 : -34);
    var accent = dark ? { r: 45, g: 212, b: 191 } : { r: 13, g: 148, b: 136 };
    var onAccent = dark ? { r: 24, g: 24, b: 27 } : { r: 244, g: 244, b: 245 };
    var muted = mix(ink, bg, 0.42);
    var hover = mix(surface, accent, 0.1);
    return {
      "--esi-bg": toHex(bg),
      "--esi-surface": toHex(surface),
      "--esi-surface-hover": toHex(hover),
      "--esi-text": toHex(ink),
      "--esi-text-muted": toHex(muted),
      "--esi-border-subtle": toHex(border),
      "--esi-accent": toHex(accent),
      "--esi-on-accent": toHex(onAccent),
      "--esi-danger": dark ? "#f87171" : "#b91c1c",
      "--esi-scheme": dark ? "dark" : "light",
    };
  }

  function apply(palette) {
    if (!palette || typeof document === "undefined") return;
    var rootEl = document.documentElement;
    Object.keys(palette).forEach(function (k) {
      rootEl.style.setProperty(k, palette[k]);
    });
    rootEl.setAttribute("data-dood-theme", palette["--esi-scheme"]);
  }

  function colorFromSkin(skin) {
    try {
      var c = skin && skin.panelBackgroundColor && skin.panelBackgroundColor.color;
      if (!c) return null;
      return { r: Number(c.red), g: Number(c.green), b: Number(c.blue) };
    } catch (e) {
      return null;
    }
  }

  /** Read the host skin now and re-apply whenever Illustrator's UI brightness changes. */
  function bind(cs) {
    function refresh() {
      var env = cs && typeof cs.getHostEnvironment === "function" ? cs.getHostEnvironment() : null;
      var bg = colorFromSkin(env && env.appSkinInfo);
      if (!bg) {
        var prefersDark =
          typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
        bg = prefersDark ? { r: 50, g: 50, b: 50 } : { r: 240, g: 240, b: 240 };
      }
      apply(paletteFor(bg));
      try {
        var font = env && env.appSkinInfo && env.appSkinInfo.baseFontSize;
        if (font && typeof document !== "undefined") {
          document.documentElement.style.setProperty("--dood-font-size", Math.max(11, Math.min(13, Number(font))) + "px");
        }
      } catch (e) {}
    }
    refresh();
    if (cs && typeof cs.addEventListener === "function") {
      cs.addEventListener(CSInterface.THEME_COLOR_CHANGED_EVENT, refresh);
    }
    return refresh;
  }

  var api = { paletteFor: paletteFor, apply: apply, bind: bind, luminance: luminance };
  root.DoodTheme = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
