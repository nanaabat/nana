/**
 * Theme-aware SVG ink — uses --esi-tm-ink-* tokens from theme-forced.css.
 * Works in SVG presentation attributes (stroke, fill) on modern browsers.
 */

export function tmInk(alpha: number): string {
  return `rgba(var(--esi-tm-ink-r), var(--esi-tm-ink-g), var(--esi-tm-ink-b), ${alpha})`;
}

export const TM_INK_SOLID = "var(--esi-tm-ink-solid)";
export const TM_STAMP_BG = "var(--esi-tm-stamp-bg)";
export const TM_STAMP_FG = "var(--esi-tm-stamp-fg)";
export const TM_HUB_FILL = "var(--esi-tm-hub-fill)";
export const TM_GLYPH_STROKE = "var(--esi-tm-glyph-stroke)";
