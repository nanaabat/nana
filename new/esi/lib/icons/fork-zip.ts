/**
 * Canonical Fork + Zip icon geometry for ESI web and Desk.
 * Keep path data in sync with `new/desktop/src/renderer/icons-fork-zip.js`.
 */

export const FORK_ZIP_VIEWBOX = "0 0 24 24";
export const FORK_ZIP_STROKE_WIDTH = "1.55";

/** Git-fork (Cursor / GitHub style). */
export const FORK_ICON_INNER = `
  <circle cx="6" cy="6" r="2.25" stroke="currentColor" stroke-width="${FORK_ZIP_STROKE_WIDTH}" fill="none"/>
  <circle cx="18" cy="6" r="2.25" stroke="currentColor" stroke-width="${FORK_ZIP_STROKE_WIDTH}" fill="none"/>
  <circle cx="6" cy="18" r="2.25" stroke="currentColor" stroke-width="${FORK_ZIP_STROKE_WIDTH}" fill="none"/>
  <path d="M6 8.25v7.5M18 8.25v1.5A5.25 5.25 0 0 1 12.75 15H6" stroke="currentColor" stroke-width="${FORK_ZIP_STROKE_WIDTH}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
`.trim();

/** Zipper / rejoin: two rails closing into one pull. */
export const ZIP_ICON_INNER = `
  <path d="M8 4v7.5L12 15l4-3.5V4" stroke="currentColor" stroke-width="${FORK_ZIP_STROKE_WIDTH}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <path d="M8 7.5h3.5M12.5 7.5H16M8.75 10.5H11.5M12.5 10.5h2.75" stroke="currentColor" stroke-width="${FORK_ZIP_STROKE_WIDTH}" stroke-linecap="round" fill="none"/>
  <path d="M12 15v5" stroke="currentColor" stroke-width="${FORK_ZIP_STROKE_WIDTH}" stroke-linecap="round" fill="none"/>
  <circle cx="12" cy="20.25" r="1.35" stroke="currentColor" stroke-width="${FORK_ZIP_STROKE_WIDTH}" fill="none"/>
`.trim();

export function forkZipSvgMarkup(
  kind: "fork" | "zip",
  size = 24,
): string {
  const inner = kind === "fork" ? FORK_ICON_INNER : ZIP_ICON_INNER;
  return `<svg width="${size}" height="${size}" viewBox="${FORK_ZIP_VIEWBOX}" fill="none" aria-hidden="true">${inner}</svg>`;
}
