import type { RoughCanvas } from "roughjs/bin/canvas";
import type { Options } from "roughjs/bin/core";

/** Spiral curl — editorial flourish for sleeves, straps, hair. */
export function drawSpiralCurl(
  rc: RoughCanvas,
  cx: number,
  cy: number,
  radius: number,
  turns: number,
  startAngle: number,
  style: Options,
  reveal: number,
) {
  if (reveal <= 0) return;
  const total = Math.max(4, Math.floor(18 * turns * reveal));
  let d = `M ${cx + Math.cos(startAngle) * radius} ${cy + Math.sin(startAngle) * radius}`;
  for (let i = 1; i <= total; i++) {
    const a = startAngle + (i / 18) * Math.PI * 2 * turns;
    const r = radius * (1 - (i / (18 * turns)) * 0.72);
    d += ` L ${cx + Math.cos(a) * r} ${cy + Math.sin(a) * r}`;
  }
  rc.path(d, style);
}

/** Scalloped hem — tiered ruffle edge. */
export function drawScallopHem(
  rc: RoughCanvas,
  left: number,
  right: number,
  y: number,
  amp: number,
  scallops: number,
  style: Options,
  reveal: number,
) {
  if (reveal <= 0) return;
  const w = right - left;
  const count = Math.max(2, Math.floor(scallops * reveal));
  let d = `M ${left} ${y}`;
  for (let i = 0; i < count; i++) {
    const x0 = left + (w / scallops) * i;
    const x1 = left + (w / scallops) * (i + 0.5);
    const x2 = left + (w / scallops) * (i + 1);
    d += ` Q ${x1} ${y + amp} ${x2} ${y}`;
  }
  rc.path(d, style);
}

/** Cascading ruffle tier. */
export function drawRuffleTier(
  rc: RoughCanvas,
  cx: number,
  y: number,
  halfW: number,
  depth: number,
  style: Options,
  reveal: number,
) {
  if (reveal <= 0) return;
  const hw = halfW * reveal;
  rc.path(
    `M ${cx - hw} ${y} Q ${cx - hw * 0.6} ${y + depth} ${cx} ${y + depth * 0.85} Q ${cx + hw * 0.6} ${y + depth} ${cx + hw} ${y}`,
    style,
  );
}

/** Fabric fold — curved crease line. */
export function drawFold(
  rc: RoughCanvas,
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number,
  style: Options,
  reveal: number,
) {
  if (reveal <= 0) return;
  const mx = x1 + (cx - x1) * reveal;
  const my = y1 + (cy - y1) * reveal;
  const ex = x1 + (x2 - x1) * reveal;
  const ey = y1 + (y2 - y1) * reveal;
  rc.path(`M ${x1} ${y1} Q ${mx} ${my} ${ex} ${ey}`, style);
}

/** Rose bloom — layered petal curls. */
export function drawRoseCurl(
  rc: RoughCanvas,
  cx: number,
  cy: number,
  size: number,
  fill: string,
  stroke: string,
  ink: Options,
  reveal: number,
) {
  if (reveal <= 0) return;
  const petals = Math.ceil(5 * reveal);
  for (let i = 0; i < petals; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const px = cx + Math.cos(a) * size * 0.55;
    const py = cy + Math.sin(a) * size * 0.45;
    rc.path(
      `M ${cx} ${cy} Q ${px} ${py - size * 0.3} ${px + Math.cos(a + 0.4) * size} ${py + Math.sin(a + 0.4) * size}`,
      { ...ink, fill, stroke, fillStyle: "solid", strokeWidth: (ink.strokeWidth ?? 1) * 0.85 },
    );
  }
  if (reveal > 0.5) {
    rc.circle(cx, cy, size * 0.35, { ...ink, fill, stroke, fillStyle: "solid", strokeWidth: 0.7 });
  }
}

/** S-curve drape trail — train / ribbon / strap. */
export function drawDrapeTrail(
  rc: RoughCanvas,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  style: Options,
  reveal: number,
) {
  if (reveal <= 0) return;
  const t = reveal;
  const mx = x0 + (x1 - x0) * t;
  const my = y0 + (y1 - y0) * t;
  const nx = x0 + (x2 - x0) * t;
  const ny = y0 + (y2 - y0) * t;
  const ex = x0 + (x3 - x0) * t;
  const ey = y0 + (y3 - y0) * t;
  rc.path(`M ${x0} ${y0} C ${mx} ${my}, ${nx} ${ny}, ${ex} ${ey}`, style);
}
