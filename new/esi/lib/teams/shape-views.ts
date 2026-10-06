/** Center a shape and scale it to 1, then flatten it to top, front, and side. */

export type Vec3 = [number, number, number];
export type Vec2 = [number, number];

export function shapeViews(points: Vec3[]): {
  normalized: Vec3[];
  top: Vec2[];
  front: Vec2[];
  side: Vec2[];
} {
  if (!points.length) return { normalized: [], top: [], front: [], side: [] };
  const center: Vec3 = [0, 0, 0];
  for (const point of points) {
    center[0] += point[0];
    center[1] += point[1];
    center[2] += point[2];
  }
  center[0] /= points.length;
  center[1] /= points.length;
  center[2] /= points.length;
  const shifted = points.map((point) => [point[0] - center[0], point[1] - center[1], point[2] - center[2]] as Vec3);
  const scale = Math.max(...shifted.flatMap((point) => point.map((value) => Math.abs(value)))) || 1;
  const normalized = shifted.map((point) => point.map((value) => value / scale) as Vec3);
  return {
    normalized,
    top: normalized.map((point) => [point[0], point[1]]),
    front: normalized.map((point) => [point[0], point[2]]),
    side: normalized.map((point) => [point[1], point[2]]),
  };
}
