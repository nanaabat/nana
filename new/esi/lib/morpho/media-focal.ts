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

export type Ii1LookKind = "single" | "matrix";

export type Ii1StoredFocal = {
  single: Ii1MediaFocal;
  /** Present when look 3 was framed on its own. Legacy 3-number strings omit this. */
  matrix?: Ii1MediaFocal;
};

function triple(x: unknown, y: unknown, zoom: unknown): Ii1MediaFocal {
  return {
    x: Number.isFinite(Number(x)) ? clamp(Number(x), 0, 100) : 50,
    y: Number.isFinite(Number(y)) ? clamp(Number(y), 0, 100) : 50,
    zoom: Number.isFinite(Number(zoom)) ? clamp(Number(zoom), 1, 3) : 1,
  };
}

/** Look 1 is the first triple. Look 3 is an optional second triple. */
export function parseIi1StoredFocal(raw: unknown): Ii1StoredFocal {
  if (typeof raw === "string") {
    const nums = raw.trim().split(/[\s,]+/).map(Number);
    const single = triple(nums[0], nums[1], nums[2]);
    if (
      nums.length >= 6 &&
      Number.isFinite(nums[3]) &&
      Number.isFinite(nums[4]) &&
      Number.isFinite(nums[5])
    ) {
      return { single, matrix: triple(nums[3], nums[4], nums[5]) };
    }
    return { single };
  }
  if (raw && typeof raw === "object") {
    const row = raw as Record<string, unknown>;
    if (row.single != null || row.matrix != null) {
      return {
        single: normalizeIi1Focal(row.single),
        matrix: row.matrix != null ? normalizeIi1Focal(row.matrix) : undefined,
      };
    }
    return {
      single: normalizeIi1Focal(row),
      matrix: row.focalMatrix != null ? normalizeIi1Focal(row.focalMatrix) : undefined,
    };
  }
  return { single: { ...II1_FOCAL_DEFAULT } };
}

/** 3 numbers when only look 1 exists. 6 numbers when look 3 has its own crop. */
export function serializeIi1StoredFocal(
  single?: Ii1MediaFocal | null,
  matrix?: Ii1MediaFocal | null,
): string | undefined {
  const s = normalizeIi1Focal(single);
  const hasMatrix = matrix != null;
  const m = hasMatrix ? normalizeIi1Focal(matrix) : null;
  const sDef = isDefaultIi1Focal(s);
  const mDef = !m || isDefaultIi1Focal(m);
  if (sDef && mDef) return undefined;
  if (!m) return serializeIi1Focal(s);
  return `${serializeIi1Focal(s)} ${serializeIi1Focal(m)}`;
}

export function focalForLook(
  step: { focal?: Ii1MediaFocal; focalMatrix?: Ii1MediaFocal } | null | undefined,
  look: Ii1LookKind,
  opts?: { inheritSingle?: boolean },
): Ii1MediaFocal | undefined {
  if (!step) return undefined;
  if (look === "matrix") {
    if (step.focalMatrix) return step.focalMatrix;
    if (opts?.inheritSingle === false) return undefined;
    return step.focal;
  }
  return step.focal;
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
