/**
 * Canonical Fork + Zip SVG for Desk (must match new/esi/lib/icons/fork-zip.ts).
 * Used in composer, fork modal, and vault clone rows.
 */
(function (root) {
  const VIEWBOX = "0 0 24 24";
  const SW = "1.55";

  const FORK_INNER =
    `<circle cx="6" cy="6" r="2.25" stroke="currentColor" stroke-width="${SW}" fill="none"/>` +
    `<circle cx="18" cy="6" r="2.25" stroke="currentColor" stroke-width="${SW}" fill="none"/>` +
    `<circle cx="6" cy="18" r="2.25" stroke="currentColor" stroke-width="${SW}" fill="none"/>` +
    `<path d="M6 8.25v7.5M18 8.25v1.5A5.25 5.25 0 0 1 12.75 15H6" stroke="currentColor" stroke-width="${SW}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;

  const ZIP_INNER =
    `<path d="M8 4v7.5L12 15l4-3.5V4" stroke="currentColor" stroke-width="${SW}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` +
    `<path d="M8 7.5h3.5M12.5 7.5H16M8.75 10.5H11.5M12.5 10.5h2.75" stroke="currentColor" stroke-width="${SW}" stroke-linecap="round" fill="none"/>` +
    `<path d="M12 15v5" stroke="currentColor" stroke-width="${SW}" stroke-linecap="round" fill="none"/>` +
    `<circle cx="12" cy="20.25" r="1.35" stroke="currentColor" stroke-width="${SW}" fill="none"/>`;

  function svg(kind, size) {
    const inner = kind === "fork" ? FORK_INNER : ZIP_INNER;
    const s = size || 16;
    return `<svg class="esi-icon esi-icon--${kind}" width="${s}" height="${s}" viewBox="${VIEWBOX}" fill="none" aria-hidden="true">${inner}</svg>`;
  }

  function labeled(kind, label, size) {
    return `${svg(kind, size)}<span>${label}</span>`;
  }

  root.EsiForkZipIcons = {
    VIEWBOX,
    FORK_INNER,
    ZIP_INNER,
    svg,
    labeled,
    fork: (size) => svg("fork", size),
    zip: (size) => svg("zip", size),
  };
})(typeof window !== "undefined" ? window : globalThis);
