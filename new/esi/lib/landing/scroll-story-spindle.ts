import {
  DEG_PER_VERSION,
  SPINDLE_CX,
  SPINDLE_CY,
  SPINDLE_RING,
  phaseForIndex,
  spindlePolar,
} from "@/lib/time-machine/spindle";

/** Arc along the moment ring — same geometry as hero time machine trail. */
export function chronicleArc(fromIdx: number, toIdx: number, r = SPINDLE_RING.moment - 6) {
  const cx = SPINDLE_CX;
  const cy = SPINDLE_CY;
  const start = fromIdx * DEG_PER_VERSION - 90;
  const end = toIdx * DEG_PER_VERSION - 90 + 4;
  const large = Math.abs(end - start) > 180 ? 1 : 0;
  const [x1, y1] = spindlePolar(cx, cy, start + 90, r);
  const [x2, y2] = spindlePolar(cx, cy, end + 90, r);
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

/** Glyphs that track CAD sketch phases: line → profile → glass → wheels. */
export const CAD_SKETCH_GLYPH_INDICES = [7, 2, 0, 8, 6, 3] as const;

export function spindleStoryState(
  segments: { wake: number; open: number; connect: number; draw: number; extrude: number },
  sketchPh: number,
  localT: number,
) {
  const { wake, open, connect, draw, extrude } = segments;

  if (extrude > 0.04) {
    const phase = Math.min(5, Math.max(0, Math.round((1 - extrude) * 5)));
    const versionNum = Math.min(5, Math.max(1, phase === 0 ? 1 : phase));
    return {
      activeIdx: 2,
      trailEndIdx: Math.min(5, versionNum),
      stamp: `v0${versionNum}`,
      isLive: false,
      accentArc: clamp01(extrude * 0.28),
      activePhase: 0,
      phaseLit: 0,
      momentRot: extrude * 28,
    };
  }

  if (draw > 0.04) {
    const idx = CAD_SKETCH_GLYPH_INDICES[Math.min(sketchPh, 5)] ?? 7;
    const blend = clamp01(sketchPh + localT * 0.22);
    return {
      activeIdx: idx,
      trailEndIdx: idx,
      stamp: sketchPh >= 5 ? "v01" : `v0${sketchPh + 1}`,
      isLive: false,
      accentArc: clamp01(0.28 + draw * 0.32),
      activePhase: 0,
      phaseLit: 0,
      momentRot: -idx * DEG_PER_VERSION,
    };
  }

  if (connect > 0.04) {
    const idx = Math.min(7, Math.floor(connect * 9));
    return {
      activeIdx: idx,
      trailEndIdx: idx,
      stamp: connect < 0.22 ? "live" : connect < 0.65 ? "link" : "SYNC",
      isLive: connect < 0.18,
      accentArc: clamp01(smoothstep(0.1, 0.88, connect) * 0.45),
      activePhase: 0,
      phaseLit: 0,
      momentRot: -connect * 52,
    };
  }

  const wakeSpin = wake * 18;
  const phaseLit = open > 0.22 ? 0 : phaseForIndex(0);
  return {
    activeIdx: 0,
    trailEndIdx: Math.min(2, Math.floor(wake * 4)),
    stamp: wake > 0.35 && open < 0.1 ? "live" : "NOW",
    isLive: open < 0.12,
    accentArc: clamp01(smoothstep(0.55, 0.95, wake) * 0.18),
    activePhase: phaseForIndex(0),
    phaseLit,
    momentRot: -wakeSpin,
  };
}

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return t * t * (3 - 2 * t);
}
