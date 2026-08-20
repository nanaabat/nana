/** Owner crop inside a collage slot. Viewers replay this; they do not edit it. */

export type Ii1MediaFocal = {
  /** Horizontal object-position, 0 to 100. */
  x: number;
  /** Vertical object-position, 0 to 100. */
  y: number;
  /** Scale on top of cover-fit, 1 to 3. */
  zoom: number;
};

export const II1_FOCAL_DEFAULT: Ii1MediaFocal = { x: 50, y: 50, zoom: 1 };

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function normalizeIi1Focal(raw: unknown): Ii1MediaFocal {
  if (typeof raw === "string") {
    const parts = raw.trim().split(/[\s,]+/);
    const x = Number(parts[0]);
    const y = Number(parts[1]);
    const zoom = Number(parts[2]);
    return {
      x: Number.isFinite(x) ? clamp(x, 0, 100) : 50,
      y: Number.isFinite(y) ? clamp(y, 0, 100) : 50,
      zoom: Number.isFinite(zoom) ? clamp(zoom, 1, 3) : 1,
    };
  }
  if (raw && typeof raw === "object") {
    const row = raw as Record<string, unknown>;
    const x = Number(row.x);
    const y = Number(row.y);
    const zoom = Number(row.zoom);
    return {
      x: Number.isFinite(x) ? clamp(x, 0, 100) : 50,
      y: Number.isFinite(y) ? clamp(y, 0, 100) : 50,
      zoom: Number.isFinite(zoom) ? clamp(zoom, 1, 3) : 1,
    };
  }
  return { ...II1_FOCAL_DEFAULT };
}

export function isDefaultIi1Focal(focal: Ii1MediaFocal): boolean {
  return (
    Math.abs(focal.x - 50) < 0.05 &&
    Math.abs(focal.y - 50) < 0.05 &&
    Math.abs(focal.zoom - 1) < 0.01
  );
}

/** Persist as "x y zoom" on esi_moment_process_options.focal */
export function serializeIi1Focal(focal: Ii1MediaFocal): string {
  const n = normalizeIi1Focal(focal);
  return `${n.x.toFixed(1)} ${n.y.toFixed(1)} ${n.zoom.toFixed(2)}`;
}

export function ii1FocalStyle(focal?: Ii1MediaFocal | null): {
  objectPosition: string;
  transformOrigin: string;
  transform?: string;
} {
  const n = normalizeIi1Focal(focal ?? II1_FOCAL_DEFAULT);
  return {
    objectPosition: `${n.x}% ${n.y}%`,
    transformOrigin: "50% 50%",
    transform: n.zoom === 1 ? undefined : `scale(${n.zoom})`,
  };
}

export function panIi1Focal(
  start: Ii1MediaFocal,
  dxPx: number,
  dyPx: number,
  paneSize: { w: number; h: number },
): Ii1MediaFocal {
  const n = normalizeIi1Focal(start);
  const w = Math.max(1, paneSize.w);
  const h = Math.max(1, paneSize.h);
  const reach = 140 * Math.max(1, n.zoom);
  const x = clamp(n.x - (dxPx / w) * reach, 0, 100);
  const y = clamp(n.y - (dyPx / h) * reach, 0, 100);
  return { ...n, x, y };
}

export function zoomIi1Focal(focal: Ii1MediaFocal, nextZoom: number): Ii1MediaFocal {
  return { ...normalizeIi1Focal(focal), zoom: clamp(nextZoom, 1, 3) };
}

export function pinchIi1Focal(
  start: Ii1MediaFocal,
  startDistance: number,
  nextDistance: number,
): Ii1MediaFocal {
  const n = normalizeIi1Focal(start);
  const from = Math.max(8, startDistance);
  const to = Math.max(8, nextDistance);
  return zoomIi1Focal(n, n.zoom * (to / from));
}
